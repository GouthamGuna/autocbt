# AutoEng ExamPortal - Open Self-Test & Assessment System

A modern, accessible, client-side examination portal built using **HTML5, CSS3, and JavaScript**, powered by an **Automobile Engineering Question Bank**.

---

## 🚀 Key Features

### 1. Highlighted Disclaimer & Reference Origin
- **Independent Online Practice Test:** Explicit notice that this is an independent digital practice test.
- **Dynamic Question Pool & Sampling:** Clearly informs candidates of the total questions currently available in the bank (**4,000 Questions**), and that the system dynamically generates **only 80 questions** in each test session.
- **Offline OMR Reference:** Clarifies that the underlying source materials describe an **offline OMR exam**, adapted here into an interactive digital self-assessment simulator.
- **Guaranteed Non-Repeated Questions:** Eliminates duplicate or repeated questions via text normalization and unique ID validation.

### 2. Day Mode (Light Theme Default) & Mobile Responsive
- **Day Mode Default:** Clean `#f8fafc` background with crisp dark `#0f172a` typography.
- **Full Mobile & iPhone Responsiveness:**
  - Dynamic viewport height (`100dvh`) and safe-area insets (`viewport-fit=cover`).
  - Slide-out **80-Question Palette Drawer** on smartphones and tablets.
  - Ergonomic thumb navigation toolbar for mobile (`← Prev`, `Clear`, `🔖 Mark`, `📋 Palette`, and full-width `Save & Next →`).

### 3. Domain Breakdown Inner Scroll & 10-by-10 Question Pagination
- **Domain Proficiency Breakdown with Inner Scroll:**
  - Contained inside an inner scrollable card (`.chapter-performance-scroll-wrap`), allowing all 11 automotive domains to be reviewed smoothly without taking over page height.
- **10-by-10 Question Solutions Review:**
  - Breaks down the 80 question solutions into **10-question pages**:
    - `Page 1: Questions 01–10`
    - `Page 2: Questions 11–20`
    - `Page 3: Questions 21–30`
    - `Page 4: Questions 31–40`
    - `Page 5: Questions 41–50`
    - `Page 6: Questions 51–60`
    - `Page 7: Questions 61–70`
    - `Page 8: Questions 71–80`
  - Includes quick page chunk tabs (`[01–10]`, `[11–20]`, etc.), `← Previous 10` / `Next 10 →` controls, and an inner scroll container (`.review-scroll-container`).

### 4. Fixed Negative Marking Scheme (+1.00 / -0.33)
- **Standard Competitive Marking (Fixed, No Custom Configuration):**
  - **Correct Answer:** `+1.00 Mark`
  - **Wrong Answer:** `-0.33 Mark` (One-Third Negative Penalty)
  - **Unattempted / Skipped:** `0.00 Mark`
- **Comprehensive Scorecard Integration:**
  - Net score formula: `Net Score = (Correct × 1.00) - (Wrong × 0.33)`.
  - Attempt & Penalty chips in performance report: `✓ Correct (+X.00)`, `✗ Wrong (-Y.YY)`, `- Skipped (0.00)`.
  - Domain Proficiency Breakdown calculates net domain scores with penalties applied.
  - 10-by-10 Solution review explicitly badges wrong answers with `✗ Incorrect (-0.33 Mark Penalty)` and correct answers with `✓ Correct (+1.00 Mark)`.

### 5. Non-Profile Open Access
- No login, registration, or candidate credential requirements. Anyone can take the test freely at any time.

### 6. Author & Maintainer Attribution
- **Developer & Maintainer:** **Gowtham Sankar Gunasekaran**
- **Website / Portfolio:** [https://gouthamguna.github.io/in/](https://gouthamguna.github.io/in/)

---

## 🏃 How to Run

### Local Server (Port 8080)
```bash
./start.sh
```
Or with Python:
```bash
python3 -m http.server 8080
```
Open **`http://localhost:8080`** in your browser.
