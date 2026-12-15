# Flowly Manual Accessibility Test Script (Android TalkBack, Keyboard & Switch Access)

**Status:** Pending physical device execution by reviewer  
**Do NOT claim `"WCAG AA compliant"` or remove the `unverified` flag from `"designed to meet WCAG 2.2 AA"` in [CLAIMS_REGISTER.md](./CLAIMS_REGISTER.md) until every section below passes on a real Android device.**

---

## Pre-Test Device Setup (Physical Android Device)
1. Enable **TalkBack**: *Settings -> Accessibility -> TalkBack -> Use TalkBack*.
2. Enable **Display size & text -> Font size: 200%** (maximum scale).
3. Enable **Remove animations / Reduce animations** (*Settings -> Accessibility -> Color and motion -> Remove animations*) when testing reduced-motion checks (Step 9).
4. Optional Switch / Keyboard check: pair a Bluetooth keyboard or enable **Switch Access** to test directional focus (`Tab` / `Shift+Tab` / `DPAD`) and the visible deep-rose focus ring (`focusRing #A72E4A`).

---

## Walkthrough Script (Run in Order)

### 1. Fresh Install & First-Launch Consent (`src/app/consent.tsx`)
- [ ] Verify the app launches directly onto the Consent screen with **zero pre-ticked switches**.
- [ ] Swipe through the screen with TalkBack: confirm the `"Choose what you share with Flowly"` heading and card headings announce as headings (`header`).
- [ ] Confirm all three legal links (`Privacy Policy`, `Terms of Service`, `Medical Disclaimer`) are reachable **before** accepting consent, open their respective screens cleanly, and Back returns to the Consent screen.
- [ ] Confirm the primary CTA announces as **disabled** until `Local cycle & symptom tracking` is turned ON.
- [ ] Toggle `Optional encrypted cloud sync` and verify the key-loss warning (`"If you lose both your passphrase and your recovery key, your cloud data cannot be recovered by us."`) is read right next to the sync option.

### 2. Onboarding & Cycle Setup (`src/app/onboarding.tsx`)
- [ ] Swipe through all 4 cards (`When did your last period start?`, `Average cycle length`, `Average period length`, `Period reminder (optional)`).
- [ ] Open the calendar modal (`Choose last period start date`): verify TalkBack stays trapped inside the modal, cannot swipe into obscured controls behind it, and pressing Android Back closes it.
- [ ] Confirm `Skip (keep off)` on Card 4 is as prominent and easy to activate as enabling reminders.
- [ ] Complete `Start tracking` and verify smooth transition to Home.

### 3. Home Dashboard & CycleRing (`src/app/(tabs)/index.tsx`, `src/components/CycleRing.tsx`)
- [ ] Swipe onto the CycleRing graphic: verify TalkBack announces **one** concise summary (`"Day X of Y, <phase>, image"`) and does **not** focus individual SVG arc paths or repeat fragments.
- [ ] Verify predictive range headline, `"Estimated range based on..."` basis line, and medical disclaimer banner do not clip or overlap at **200% font size** (both Portrait and Landscape).
- [ ] Activate `"Log period started"` / `"Log period ended"` and verify Toast banner (`"Period start logged..."`) is spoken automatically via live announcement.

### 4. Calendar Navigation & Add/Edit Day Log (`src/app/(tabs)/calendar.tsx`, `DayLogBottomSheet.tsx`)
- [ ] Check day cells visually & with TalkBack: confirm Period (`●`), Predicted (`◦`), Estimated fertile when enabled (`✦`), and Today (`dark outline ring`) are distinguishable **without relying on color alone**.
- [ ] Swipe onto several day cells: confirm full date plus state (`"April 14, 2026, today, period day, has logged entry"`) is announced clearly, and cells are comfortably tappable (`>= 48dp` hit region).
- [ ] Tap a day cell to open `DayLogBottomSheet`:
  - [ ] Verify focus lands inside the sheet (`heading`) and TalkBack stays confined to the sheet.
  - [ ] Toggle Flow, Symptoms, and Mood radios; verify selected state announces (`checked` / `selected`).
  - [ ] Tap Notes `TextInput`: confirm visible `"Notes (optional)"` label is present, keyboard does not obscure input, and Android Back closes the modal cleanly.

### 5. Pain & Cramp Relief (`src/app/(tabs)/relief.tsx`, `RoseSlider.tsx`, `BreathingExerciseModal.tsx`)
- [ ] Test the Pain Slider (`RoseSlider`):
  - [ ] Verify TalkBack swipe up/down adjusts the value on the adjustable track (`1–10`).
  - [ ] Verify the `−` (`Decrease pain level`) and `+` (`Increase pain level`) **48x48dp single-pointer buttons** work via tap and Switch/Keyboard without dragging.
- [ ] Open `BreathingExerciseModal` (`4-7-8 Guided Breath`) and verify step cues update politely without reading every 1-second tick redundantly.
- [ ] Start & pause the local audio player and verify `"Warm Rain and Soft Chimes"` does not truncate at 200% font size.

### 6. Mood Support & Helpline Links (`src/app/(tabs)/mood.tsx`, `MoodTrendChart.tsx`)
- [ ] Log a mood and tap `"Cheer me up"`: verify the new affirmation is announced automatically via TalkBack (`AccessibilityInfo.announceForAccessibility`).
- [ ] Focus `MoodTrendChart`: verify TalkBack reads one summary for the curve and clear legend labels without entering individual SVG `<Path>`/`<Circle>` elements.
- [ ] Open `"If you're struggling"` modal:
  - [ ] Focus each Tele-MANAS & Emergency link (`14416`, `1-800-891-4416`, `112`).
  - [ ] Confirm TalkBack announces **both the phone number and `"Opens phone dialer."`**.
  - [ ] Tap one number and verify the OS Phone dialer opens cleanly.

### 7. Cycle-Synced Nutrition (`src/app/(tabs)/nutrition.tsx`)
- [ ] At **200% font size**, confirm `"Eat more of"` and `"Go easy on"` cards stack cleanly in a single vertical column with zero overlapping or clipped text.
- [ ] Toggle a Craving Swap checkbox and confirm `checkbox` role + `checked`/`not checked` state announce properly.
- [ ] Verify botanical meal illustrations are skipped cleanly by TalkBack (`importantForAccessibility="no-hide-descendants"`).

### 8. Settings Toggles, E2EE Sync Form, Export & Delete Data (`settings.tsx`, `privacy.tsx`)
- [ ] Enable `"Show estimated fertile window (not for contraception)"` and confirm CycleRing and Calendar labels + `"Est. fertile*"` cue update; turn it back OFF and confirm ovulation/fertile labels disappear.
- [ ] Open `"Set up optional encrypted sync"`:
  - [ ] Confirm visible field labels (`Email`, `Login password`, `Separate E2EE passphrase`), focus ring outlines, and labeled **Show / Hide** toggle buttons work cleanly.
  - [ ] Leave fields invalid and tap `Connect`: verify inline error announces via TalkBack identifying the field and how to fix it.
  - [ ] Confirm Recovery Key starts **hidden** behind its `Show` toggle so TalkBack does not announce secrets unintentionally until explicitly revealed, and verify press-and-hold copy/paste works when shown.
- [ ] Test **Export JSON backup** (`expo-sharing`) and return cleanly.
- [ ] Open **Privacy & Consent** -> `"Withdraw consent"` / `"Delete all my local data now"` -> confirm deletion dialog is readable at 200% scale, non-guilt-tripping, and erases state cleanly back to Consent.

### 9. Reduce Motion & Orientation Pass
- [ ] With **Remove animations / Reduce animations ON**: verify `SkeletonCard` stops pulsing, `Mood` breathing circle stops scaling, and modals/navigation do not animate unnecessarily (`reducedMotion`).
- [ ] Rotate device to **Landscape** on Home, Calendar, Mood, Relief, Nutrition, Settings, and Consent: confirm all content remains reachable via scroll with zero horizontal cutoff.

### 10. All 14 Modal Overlays — Android TalkBack Isolation & Trigger Return
*(Jest verifies `importantForAccessibility="no-hide-descendants"` and `accessibilityElementsHidden={true}` on background containers, plus `useModalFocus` scheduling, in mocked tests — **Jest cannot prove real Android TalkBack focus trapping or return**. Verify each overlay manually below: open via its trigger, swipe repeatedly to confirm background elements are unreachable, press Android Back or Close, and confirm TalkBack focus returns to the exact trigger button.)*

- [ ] `RoseCalendarPickerModal` ([src/components/RoseCalendarPickerModal.tsx](file:///c:/Users/pushp/Desktop/Flowly/src/components/RoseCalendarPickerModal.tsx)) via `Choose last period start date` in Onboarding
- [ ] `DayLogBottomSheet` ([src/features/tracking/DayLogBottomSheet.tsx](file:///c:/Users/pushp/Desktop/Flowly/src/features/tracking/DayLogBottomSheet.tsx)) via `Quick log flow` pill on Home
- [ ] `DayLogBottomSheet` via day cell / selected-day preview card on Calendar
- [ ] `BreathingExerciseModal` ([src/features/relief/BreathingExerciseModal.tsx](file:///c:/Users/pushp/Desktop/Flowly/src/features/relief/BreathingExerciseModal.tsx)) via breathing card on Relief
- [ ] `PracticeDetailModal` ([src/features/relief/PracticeDetailModal.tsx](file:///c:/Users/pushp/Desktop/Flowly/src/features/relief/PracticeDetailModal.tsx)) via yoga/heat practice card on Relief
- [ ] `"When to check in with a doctor"` Modal ([src/app/(tabs)/relief.tsx](file:///c:/Users/pushp/Desktop/Flowly/src/app/(tabs)/relief.tsx)) via doctor banner on Relief
- [ ] `"If you're struggling"` Helpline Modal ([src/app/(tabs)/mood.tsx](file:///c:/Users/pushp/Desktop/Flowly/src/app/(tabs)/mood.tsx)) via `"If you're struggling"` card on Mood
- [ ] `RoseTimePickerModal` ([src/components/RoseTimePickerModal.tsx](file:///c:/Users/pushp/Desktop/Flowly/src/components/RoseTimePickerModal.tsx)) via `"Change daily reminder time"` pill in Settings
- [ ] `"Optional Encrypted Sync"` Modal ([src/app/settings.tsx](file:///c:/Users/pushp/Desktop/Flowly/src/app/settings.tsx)) via `"Set up / Manage encrypted sync"` in Settings
- [ ] `"Delete all Flowly data?"` Modal ([src/app/settings.tsx](file:///c:/Users/pushp/Desktop/Flowly/src/app/settings.tsx)) via `"Delete all data"` in Settings
- [ ] `"Withdraw local processing consent?"` Modal ([src/app/privacy.tsx](file:///c:/Users/pushp/Desktop/Flowly/src/app/privacy.tsx)) via local processing switch in Privacy & Consent
- [ ] `"Delete all local data now?"` Modal ([src/app/privacy.tsx](file:///c:/Users/pushp/Desktop/Flowly/src/app/privacy.tsx)) via `"Delete all my local data now"` inside withdraw modal
- [ ] `"Withdraw cloud sync consent?"` Modal ([src/app/privacy.tsx](file:///c:/Users/pushp/Desktop/Flowly/src/app/privacy.tsx)) via cloud sync switch (when active) in Privacy & Consent
- [ ] `"Delete cloud account & data"` Modal ([src/app/privacy.tsx](file:///c:/Users/pushp/Desktop/Flowly/src/app/privacy.tsx)) via `"Delete my cloud data now"` in Privacy & Consent
- [ ] `"Erase unreadable local data?"` Modal ([src/app/recovery.tsx](file:///c:/Users/pushp/Desktop/Flowly/src/app/recovery.tsx)) via `"Erase and start fresh"` on Recovery screen
- [ ] `ToastBanner` ([src/components/ToastBanner.tsx](file:///c:/Users/pushp/Desktop/Flowly/src/components/ToastBanner.tsx)) passive status banner (`pointerEvents="none"`, `accessibilityLiveRegion="polite"`): confirm spoken without stealing focus or blocking swipes.

---

**Reviewer Sign-off:**  
Tester Name: `[REVIEWER_NAME]` | Device / Android Version: `[DEVICE_MODEL_AND_OS]` | Date: `[YYYY-MM-DD]` | Result: `[PASS / FAIL + NOTES]`
