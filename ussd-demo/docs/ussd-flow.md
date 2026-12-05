# USSD flow

The same flow runs in the browser simulator and the server.

## Screens

### 1. Language

```
CON Welcome
1 English
2 አማርኛ
```

The first input is the language. Every later screen is rendered in that language.

### 2. Main menu

```
CON Main menu
1 Report a concern
2 Check or repeat
9 Language
0 Exit
```

- `9` toggles language on any menu screen.
- `0` ends the session on any screen.

### 3. Report: urgency

```
CON How urgent is it?
1 Early warning
2 Serious
3 Emergency
0 Exit
```

Canonical severities: `early`, `serious`, `emergency`. `emergency` is escalated
immediately. `serious` escalates after 48 hours unanswered.

### 4. Report: consent to contact

```
CON May we send one discreet SMS?
1 Yes
2 No
0 Exit
```

- `1` sends one SMS immediately and stores only `HMAC(phone)`.
- `2` stores no phone data at all.

### 5. Report: result

```
END Thank you. Case code: 48217730
Keep it private.
```

### 6. Check or repeat a case

```
CON Enter your 8-digit case code
0 Exit
```

If the code is unknown:

```
END No case found.
```

Otherwise the status screen is a `CON`, so she can act on it:

```
CON Case 48217730
serious, new
1 Report it again
2 Main menu
0 Exit
```

### 7. Report the same case again

```
CON Report it again as serious?
1 Yes
2 No
0 Exit
```

Choosing `1` reopens the case, marks it escalated, increments the repeat count,
and ends:

```
END Recorded. Case 48217730 escalated.
```

Choosing `2` returns to the main menu.

## Input mapping

| Input | Meaning |
|---|---|
| `0` | Exit, any screen |
| `9` | Toggle language, menu screens only |
| `1`/`2`/`3` | Menu choice on the current screen |
| `1` on the status screen | Report the same case again |
| `2` on the status screen | Return to the main menu |
| 8 digits | Case code on the check screen |

`9` is deliberately not special on the code screen, because it is a valid digit
in a code.

## Edge cases

- Invalid menu input re-renders the current screen.
- Africa's Talking retries are idempotent per `sessionId`, including repeats.
- `text` is parsed as the cumulative chain, e.g. `1*1*2*1`.
- Empty segments are ignored.
- A repeat reopens the case (`status = new`), sets `escalated = true`, updates
  `lastReportedAt`, and increments `reportCount`.
- If the case has a stored phone hash, a repeat from a different phone is
  rejected as "No case found".

## Carrier notes

- USSD input is digits, so case codes are numeric, not `FV-1234`.
- Ethiopic script may require UCS-2, which shortens each screen. Keep Amharic
  strings as short as possible.
- Confirm with the organisers and Africa's Talking that the target Ethiopian
  carrier carries Ethiopic USSD at all. If not, keep English as the fallback.
- A real short code is a commercial and regulatory question, not just a sandbox
  setting.

## Adding a language

1. Add a table in `web/ussd-engine.js`.
2. Update `textFor()`.
3. Add the option to the language screen.
4. Keep the same input numbers so muscle memory and the demo stay consistent.
5. Have a native speaker review the wording before the demo.
