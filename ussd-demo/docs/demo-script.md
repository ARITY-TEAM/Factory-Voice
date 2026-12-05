# Demo script (about 10 minutes)

## Before you start

- `npm install && npm start`
- Open `http://localhost:3000` on a mobile-width window.
- Have the AT sandbox simulator and ngrok ready if you will show live mode.
- Use fictional numbers only.
- Say clearly: "This is a prototype with synthetic data."

## 1. The problem (1 min)

"The moment a girl decides to seek help should not be the moment she faces
another barrier. Many workers have no smartphone, no data, and no safe way to
report. USSD works on any handset."

## 2. The worker phone (3 min)

1. Click **Dial *712#**.
2. Choose **1 English** (or **2 አማርኛ**).
3. Choose **1 Report a concern**.
4. Choose **2 Serious**.
5. Choose **1 Yes** to a discreet SMS.
6. Point out the case code on screen.

Then show:

- Press **9** on a menu to switch language.
- Press **0** to leave from any screen.
- Option **2 Check or repeat**, enter the code, and show the status.
- On the status screen choose **1 Report it again** to show that a repeat
  reopens and escalates the same case instead of creating a new one.
- Or use the one-tap **Report again** shortcut on the phone panel.

## 3. The dashboard (2 min)

- The new case appears with severity, department, status and age.
- Change the status to **Acknowledged**.
- Click **Flag** to mark retaliation; show that it escalates.
- Report the same case again and show the **Reports x2** and **Escalated** badges.
- Click **Skip 48 hours**; show a serious unanswered case escalate.
- Show the **Reports by department** chart.

## 4. The privacy story (2 min)

- No name, no raw number, no story.
- The SMS is sent during the session; only a keyed hash is kept, and only with
  consent.
- The SMS says only: "Your reference is 12345678. Reply STATUS 12345678 for an
  update." It never names abuse or the factory.
- The dashboard feed is admin-only.

## 5. The real backend (1 min)

- Show `POST /ussd` and `POST /sms` in the AT sandbox.
- If live, enable **Use live backend**, paste the ngrok URL, connect, and repeat
  one report.
- Say that the browser simulator and the server import the same menu file, so the
  demo cannot drift from the real flow.

## 6. Honest limits (1 min)

- Amharic on USSD depends on carrier support and needs native-speaker review.
- Afaan Oromoo and Tigrinya are not built yet.
- A real Ethiopian short code is an organisers/telecom question.
- This is not an emergency service and does not contact anyone automatically.

## Avoid saying

- "We detect abuse."
- "This is fully anonymous."
- "We contact help for you."
- "The shelter/hotline is verified."
- "Exit erases all traces."

## Central message

> The moment a girl decides to seek help should not be the moment she faces
> another barrier.
