#!/bin/bash
# Sets up Hayer Home Healthcare Timesheets on Google Cloud. Run it in Cloud Shell. Safe to run again: finished steps are skipped.
set -euo pipefail
HERE=$(cd "$(dirname "$0")" && pwd); REGION=us-central1; DB=hts-db; APP=hayer-timesheets; SENDER=info@hayerhhc.com; SAVED=$HOME/.hayer-timesheets
SITE=https://hayerhhc.com/timesheets-test
say() { printf '\n\033[1;34m%s\033[0m\n' "$*"; }
stop() { trap - ERR; printf '\n\033[1;31mSTOPPED: %s\033[0m\nNothing was deleted. After fixing this, run the same command again.\n' "$*"; exit 1; }
trap 'stop "a step did not finish. Send Claude a screenshot of the lines above."' ERR
again() { local n; for n in 1 2 3 4 5 6 7 8; do if "$@" >/tmp/hts.log 2>&1; then return 0; fi; sleep 10; done; cat /tmp/hts.log; return 1; }
random() { openssl rand -hex 32; }

WHO=$(gcloud config get-value account 2>/dev/null)
say "Signed in as: $WHO"
[[ $WHO == *@hayerhhc.com ]] || stop "sign in to Google Cloud as $SENDER first. You are signed in as $WHO."

say "Before we start: the HIPAA agreement for Google Cloud"
echo "Open  console.cloud.google.com/iam-admin/privacy  and accept the Google Cloud HIPAA Business Associate Addendum."
echo "It is separate from the one you accepted for Gmail."
read -rp 'Type YES if you accepted it, or LATER to set up now and use made-up names only: ' BAA
[[ ${BAA^^} == YES || ${BAA^^} == LATER ]] || stop "please run it again and type YES or LATER."

say "Step 1 of 8: project and billing"
if [[ -f $SAVED ]]; then PROJECT=$(cat "$SAVED"); else
  PROJECT=hayer-timesheets-$(openssl rand -hex 3); ORG=$(gcloud organizations list --format='value(name)' 2>/dev/null | head -1 || true)
  gcloud projects create "$PROJECT" --name='Hayer Timesheets' ${ORG:+--organization="${ORG#organizations/}"}; echo "$PROJECT" > "$SAVED"
fi
gcloud config set project "$PROJECT" 2>/dev/null; echo "Project: $PROJECT"
if [[ $(gcloud billing projects describe "$PROJECT" --format='value(billingEnabled)') != True ]]; then
  mapfile -t BILL < <(gcloud billing accounts list --filter='open=true' --format='value(name)')
  [[ ${#BILL[@]} -gt 0 ]] || stop "there is no billing account yet. Open console.cloud.google.com/billing, add your card, then run this again."
  PICK=${BILL[0]}
  if [[ ${#BILL[@]} -gt 1 ]]; then gcloud billing accounts list --filter='open=true'; read -rp 'Paste the ACCOUNT_ID to use: ' PICK; fi
  gcloud billing projects link "$PROJECT" --billing-account="${PICK#billingAccounts/}" >/dev/null
fi
echo "Billing is on."

say "Step 2 of 8: turning on the Google services (about 1 minute)"
again gcloud services enable run.googleapis.com sqladmin.googleapis.com secretmanager.googleapis.com cloudbuild.googleapis.com artifactregistry.googleapis.com cloudscheduler.googleapis.com storage.googleapis.com iam.googleapis.com cloudresourcemanager.googleapis.com

say "Step 3 of 8: the email password"
has_secret() { gcloud secrets versions describe latest --secret="$1" >/dev/null 2>&1; }
put_secret() { gcloud secrets describe "$1" >/dev/null 2>&1 </dev/null || gcloud secrets create "$1" --replication-policy=automatic >/dev/null 2>&1 </dev/null; gcloud secrets versions add "$1" --data-file=- >/dev/null 2>&1; }
if has_secret hts-smtp-pass; then echo "Already saved."; else
  echo "Make a new App Password at  myaccount.google.com/apppasswords  signed in as $SENDER. Name it: Hayer Google Cloud"
  for n in 1 2 3; do
    read -rsp 'Paste the 16 letters here (nothing will show), then press Enter: ' P; echo; P=${P//[[:space:]]/}
    if P="$P" U="$SENDER" python3 -c "import os,smtplib; s=smtplib.SMTP_SSL('smtp.gmail.com',465,timeout=20); s.login(os.environ['U'],os.environ['P']); s.quit()" 2>/dev/null; then printf %s "$P" | put_secret hts-smtp-pass; echo "Google accepted it."; break; fi
    echo "Google did not accept that password. Try again."; [[ $n -lt 3 ]] || stop "the App Password was refused three times."
  done; unset P
fi
if ! has_secret hts-recovery; then
  echo "Which office email addresses may reset the administrator password? Type one or two, with a comma between them."
  read -rp 'Addresses: ' MAILS; MAILS=${MAILS//[[:space:]]/}; MAILS=${MAILS,,}
  [[ $MAILS =~ ^[a-z0-9._-]+@[a-z0-9.-]+\.[a-z]+(,[a-z0-9._-]+@[a-z0-9.-]+\.[a-z]+)?$ ]] || stop "that does not look like one or two email addresses."
  printf %s "$MAILS" | put_secret hts-recovery; unset MAILS
fi
for s in hts-data-key hts-tick-key hts-db-pass; do has_secret $s || random | tr -d '\n' | put_secret $s; done

say "Step 4 of 8: the private database (5 to 15 minutes, please keep this window open)"
if ! gcloud sql instances describe $DB >/dev/null 2>&1; then
  gcloud sql instances create $DB --database-version=POSTGRES_17 --edition=enterprise --tier=db-f1-micro --region=$REGION --storage-size=10GB --storage-auto-increase --ssl-mode=ENCRYPTED_ONLY \
    --backup-start-time=08:00 --enable-point-in-time-recovery --retained-backups-count=30 --deletion-protection --async >/dev/null
fi
until [[ $(gcloud sql instances describe $DB --format='value(state)') == RUNNABLE ]]; do printf .; sleep 15; done; echo " ready."
gcloud sql databases describe hts --instance=$DB >/dev/null 2>&1 || again gcloud sql databases create hts --instance=$DB
DBPASS=$(gcloud secrets versions access latest --secret=hts-db-pass)
if gcloud sql users list --instance=$DB --format='value(name)' | grep -qx hts; then again gcloud sql users set-password hts --instance=$DB --password="$DBPASS"; else again gcloud sql users create hts --instance=$DB --password="$DBPASS"; fi; unset DBPASS

say "Step 5 of 8: private file storage for backups"
BUCKET=$PROJECT-private
gcloud storage buckets describe "gs://$BUCKET" >/dev/null 2>&1 || gcloud storage buckets create "gs://$BUCKET" --location=$REGION --uniform-bucket-level-access --public-access-prevention --soft-delete-duration=30d

say "Step 6 of 8: permissions, each with only what it needs"
RUNNER=hts-app@$PROJECT.iam.gserviceaccount.com; BUILDER=hts-build@$PROJECT.iam.gserviceaccount.com
for a in hts-app hts-build; do gcloud iam service-accounts describe "$a@$PROJECT.iam.gserviceaccount.com" >/dev/null 2>&1 || gcloud iam service-accounts create $a >/dev/null; done
again gcloud projects add-iam-policy-binding "$PROJECT" --member="serviceAccount:$RUNNER" --role=roles/cloudsql.client --condition=None
again gcloud projects add-iam-policy-binding "$PROJECT" --member="serviceAccount:$BUILDER" --role=roles/run.builder --condition=None
again gcloud storage buckets add-iam-policy-binding "gs://$BUCKET" --member="serviceAccount:$RUNNER" --role=roles/storage.objectAdmin
for s in hts-smtp-pass hts-data-key hts-tick-key hts-db-pass hts-recovery; do again gcloud secrets add-iam-policy-binding $s --member="serviceAccount:$RUNNER" --role=roles/secretmanager.secretAccessor; done
# Google keeps a record of who opened the keys and the stored backups.
gcloud projects get-iam-policy "$PROJECT" --format=json > /tmp/hts-policy.json
python3 - <<'P'
import json
p = json.load(open('/tmp/hts-policy.json')); c = {x['service']: x for x in p.get('auditConfigs', [])}
for s in ('storage.googleapis.com', 'secretmanager.googleapis.com', 'cloudsql.googleapis.com'):
    c[s] = {'service': s, 'auditLogConfigs': [{'logType': t} for t in ('ADMIN_READ', 'DATA_READ', 'DATA_WRITE')]}
p['auditConfigs'] = list(c.values()); json.dump(p, open('/tmp/hts-policy.json', 'w'))
P
again gcloud projects set-iam-policy "$PROJECT" /tmp/hts-policy.json; rm -f /tmp/hts-policy.json

say "Step 7 of 8: starting the timesheet system (3 to 6 minutes)"
WORK=$(mktemp -d); cp "$HERE"/{server.js,tables.sql,package.json,package-lock.json,Dockerfile} "$WORK/"; mkdir "$WORK/assets"
cp "$HERE"/../timesheets-test/fonts/{Inter_400Regular,Inter_700Bold,Whisper_400Regular}.ttf "$HERE/../timesheets-test/logo.png" "$WORK/assets/"
ROW=$(gcloud sql instances describe $DB --format='value(connectionName)')
gcloud run deploy $APP --source="$WORK" --region=$REGION --quiet --no-invoker-iam-check --service-account="$RUNNER" --build-service-account="projects/$PROJECT/serviceAccounts/$BUILDER" \
  --add-cloudsql-instances="$ROW" --memory=1Gi --cpu=1 --timeout=300 --min-instances=0 --max-instances=3 \
  --set-env-vars="^|^DB_HOST=/cloudsql/$ROW|BUCKET=$BUCKET|PUBLIC_URL=$SITE|OFFICE_EMAIL=$SENDER|SMTP_USER=$SENDER|ORIGINS=https://hayerhhc.com,https://www.hayerhhc.com|FIRST_ADMIN=hayerhhc" \
  --set-secrets=SMTP_PASS=hts-smtp-pass:latest,DATA_KEY=hts-data-key:latest,TICK_KEY=hts-tick-key:latest,DB_PASS=hts-db-pass:latest,RECOVERY_EMAILS=hts-recovery:latest
rm -rf "$WORK"; URL=$(gcloud run services describe $APP --region=$REGION --format='value(status.url)')

say "Step 8 of 8: the 5-minute timer, and a check"
TICK=$(gcloud secrets versions access latest --secret=hts-tick-key)
gcloud scheduler jobs describe hts-tick --location=$REGION >/dev/null 2>&1 || again gcloud scheduler jobs create http hts-tick --location=$REGION --schedule='*/5 * * * *' --time-zone=America/New_York --uri="$URL/timesheets/hooks/tick" --http-method=POST --headers="X-Tick=$TICK" --attempt-deadline=300s
CODE=$(curl -s -o /dev/null -w '%{http_code}' -m 290 -X POST -H "X-Tick: $TICK" "$URL/timesheets/hooks/tick" || true); unset TICK
[[ $CODE == 200 ]] || stop "the system started but did not answer correctly (code $CODE)."

say "DONE. The timesheet system is running on Google Cloud."
echo "Send this address to Claude (it is not a secret):"
printf '\n    %s\n\n' "$URL"
[[ ${BAA^^} == YES ]] || echo "Use made-up names only until the Google Cloud HIPAA agreement is accepted."
