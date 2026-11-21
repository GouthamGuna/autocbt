/**
 * AutoEng ExamPortal - Core Application Engine
 * Open Self-Test & Assessment System
 * 
 * Features:
 * - Completely non-profile & open access (no registration, no user profile).
 * - Fixed 80-question test session with 80-minute countdown timer.
 * - Guaranteed non-repeated question sampling (strict text deduplication).
 * - Full interactive 80-question palette with color coding and filters.
 * - Detailed performance analytics and question solutions review.
 */

(function () {
  'use strict';

  const FIXED_QUESTION_COUNT = 80;
  const FIXED_DURATION_MINUTES = 80;

  // =========================================================================
  // STATE MANAGEMENT
  // =========================================================================

  const state = {
    // Question Bank Reference
    allQuestions: [],
    chaptersMap: {},

    // Test Configuration (Fixed)
    config: {
      totalQuestions: FIXED_QUESTION_COUNT,
      durationMinutes: FIXED_DURATION_MINUTES,
      markingScheme: "fixed_third", // Fixed -0.33 per wrong answer
      negativePenalty: 0.33,
      selectedChapters: new Set()
    },

    // Active Test Run
    activeExam: {
      questions: [],
      currentIndex: 0,
      responses: {}, // index -> { selected: 'A', status: 'answered', timeSpent: 0 }
      visited: new Set(),
      timeRemaining: FIXED_DURATION_MINUTES * 60,
      totalDuration: FIXED_DURATION_MINUTES * 60,
      timerId: null,
      startTime: null,
      endTime: null,
      paletteFilter: "all"
    },

    // Results Cache
    results: null,

    // Review Pagination State (10 Questions Per Page)
    review: {
      filter: 'all',
      currentPage: 1,
      pageSize: 10
    }
  };

  // =========================================================================
  // DOM ELEMENT SELECTORS
  // =========================================================================

  const els = {
    // Views
    welcomeView: document.getElementById('welcome-view'),
    examView: document.getElementById('exam-view'),
    resultView: document.getElementById('result-view'),

    // Theme Toggles
    themeToggleBtn: document.getElementById('theme-toggle-btn'),
    examThemeToggleBtn: document.getElementById('btn-exam-theme-toggle'),

    // Setup Elements
    totalAvailableQuestions: document.getElementById('total-available-questions'),
    disclaimerTotalQCount: document.getElementById('disclaimer-total-q-count'),
    chaptersListContainer: document.getElementById('chapters-list-container'),
    btnSelectAllChapters: document.getElementById('btn-select-all-chapters'),
    btnClearAllChapters: document.getElementById('btn-clear-all-chapters'),
    launchSummaryText: document.getElementById('launch-summary-text'),
    btnStartExam: document.getElementById('btn-start-exam'),

    // Exam View Elements
    timerBox: document.getElementById('timer-box'),
    timerDigits: document.getElementById('timer-digits'),
    questionCard: document.getElementById('question-card'),
    btnInstructionsToggle: document.getElementById('btn-instructions-toggle'),
    btnFullscreenToggle: document.getElementById('btn-fullscreen-toggle'),

    currentQNumberBadge: document.getElementById('current-q-number-badge'),
    currentQChapter: document.getElementById('current-q-chapter'),
    currentQTopic: document.getElementById('current-q-topic'),
    currentQMarks: document.getElementById('current-q-marks'),
    currentQuestionText: document.getElementById('current-question-text'),
    optionsContainer: document.getElementById('options-container'),
    practiceExpBox: document.getElementById('practice-explanation-box'),
    practiceExpText: document.getElementById('practice-explanation-text'),

    btnPrevQuestion: document.getElementById('btn-prev-question'),
    btnClearResponse: document.getElementById('btn-clear-response'),
    btnMarkReview: document.getElementById('btn-mark-review'),
    btnSaveNext: document.getElementById('btn-save-next'),

    // Palette & Sidebar
    palettePane: document.getElementById('palette-pane'),
    paletteOverlay: document.getElementById('palette-overlay'),
    btnMobilePaletteToggle: document.getElementById('btn-mobile-palette-toggle'),
    btnFooterPaletteToggle: document.getElementById('btn-footer-palette-toggle'),
    btnCloseMobilePalette: document.getElementById('btn-close-mobile-palette'),
    statAnswered: document.getElementById('stat-answered'),
    statNotAnswered: document.getElementById('stat-not-answered'),
    statMarked: document.getElementById('stat-marked'),
    statAnsweredMarked: document.getElementById('stat-answered-marked'),
    statNotVisited: document.getElementById('stat-not-visited'),
    paletteFilters: document.querySelectorAll('.palette-filter-btn'),
    paletteGrid: document.getElementById('palette-grid'),
    btnOpenSubmitModal: document.getElementById('btn-open-submit-modal'),

    // Submit Modal
    submitConfirmModal: document.getElementById('submit-confirm-modal'),
    btnCloseSubmitModal: document.getElementById('btn-close-submit-modal'),
    btnCancelSubmit: document.getElementById('btn-cancel-submit'),
    btnFinalConfirmSubmit: document.getElementById('btn-final-confirm-submit'),
    modalSumAnswered: document.getElementById('modal-sum-answered'),
    modalSumAnsweredPct: document.getElementById('modal-sum-answered-pct'),
    modalSumMarked: document.getElementById('modal-sum-marked'),
    modalSumMarkedPct: document.getElementById('modal-sum-marked-pct'),
    modalSumUnanswered: document.getElementById('modal-sum-unanswered'),
    modalSumUnansweredPct: document.getElementById('modal-sum-unanswered-pct'),
    modalSumTotal: document.getElementById('modal-sum-total'),
    unansweredWarning: document.getElementById('unanswered-warning'),

    // Instructions Modal
    instructionsModal: document.getElementById('instructions-modal'),
    btnCloseInstructionsModal: document.getElementById('btn-close-instructions-modal'),
    btnDismissInstructions: document.getElementById('btn-dismiss-instructions'),

    // Result View Elements
    resExamDate: document.getElementById('res-exam-date'),
    resMarkingSchemeText: document.getElementById('res-marking-scheme-text'),
    resBadgeStatus: document.getElementById('res-badge-status'),
    metricFinalScore: document.getElementById('metric-final-score'),
    metricScorePercent: document.getElementById('metric-score-percent'),
    metricAccuracy: document.getElementById('metric-accuracy'),
    metricTimeSpent: document.getElementById('metric-time-spent'),
    metricTimeTotal: document.getElementById('metric-time-total'),
    chipCorrect: document.getElementById('chip-correct'),
    chipIncorrect: document.getElementById('chip-incorrect'),
    chipSkipped: document.getElementById('chip-skipped'),
    chapterPerformanceList: document.getElementById('chapter-performance-list'),
    reviewQuestionsList: document.getElementById('review-questions-list'),
    reviewPaginationInfo: document.getElementById('review-pagination-info'),
    reviewPagesList: document.getElementById('review-pages-list'),
    btnReviewPrevPage: document.getElementById('btn-review-prev-page'),
    btnReviewNextPage: document.getElementById('btn-review-next-page'),
    reviewPageIndicator: document.getElementById('review-page-indicator'),
    btnPrintResult: document.getElementById('btn-print-result'),
    btnRetakeExam: document.getElementById('btn-retake-exam'),
    revCountAll: document.getElementById('rev-count-all'),
    revCountCorrect: document.getElementById('rev-count-correct'),
    revCountIncorrect: document.getElementById('rev-count-incorrect'),
    revCountSkipped: document.getElementById('rev-count-skipped'),
    reviewFilterBtns: document.querySelectorAll('.review-btn'),

    // Toast Container
    toastContainer: document.getElementById('toast-container')
  };

  // =========================================================================
  // UTILITY HELPERS
  // =========================================================================

  function showToast(message, duration = 3000) {
    if (!els.toastContainer) return;
    const toast = document.createElement('div');
    toast.className = 'toast';
    toast.textContent = message;
    els.toastContainer.appendChild(toast);
    setTimeout(() => {
      toast.remove();
    }, duration);
  }

  function formatTime(seconds) {
    const hrs = Math.floor(seconds / 3600);
    const mins = Math.floor((seconds % 3600) / 60);
    const secs = seconds % 60;
    const pad = (n) => String(n).padStart(2, '0');
    return `${pad(hrs)}:${pad(mins)}:${pad(secs)}`;
  }

  function formatHumanTime(seconds) {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}m ${secs}s`;
  }

  function switchView(viewName) {
    [els.welcomeView, els.examView, els.resultView].forEach(v => {
      if (v) v.classList.remove('active');
    });
    if (viewName === 'welcome' && els.welcomeView) {
      els.welcomeView.classList.add('active');
      window.scrollTo(0, 0);
    } else if (viewName === 'exam' && els.examView) {
      els.examView.classList.add('active');
    } else if (viewName === 'result' && els.resultView) {
      els.resultView.classList.add('active');
      window.scrollTo(0, 0);
    }
  }

  function escapeHtml(str) {
    if (!str) return '';
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#039;');
  }

  function normalizeText(text) {
    if (!text) return '';
    return text.trim().toLowerCase().replace(/\s+/g, ' ');
  }

  // =========================================================================
  // DATASET INITIALIZATION
  // =========================================================================

  async function loadQuestionsData() {
    // 1. Check window.EXAM_DATA
    if (window.EXAM_DATA && Array.isArray(window.EXAM_DATA.questions)) {
      state.allQuestions = window.EXAM_DATA.questions;
      initChaptersFromData();
      return;
    }

    // 2. Try fetching JSON dataset
    try {
      const res = await fetch('datasets/Automobile_Engineering_4000_MCQ_Question_Bank (2).json');
      if (res.ok) {
        const json = await res.json();
        state.allQuestions = json.questions || [];
        initChaptersFromData();
        return;
      }
    } catch (e) {
      console.warn("Could not fetch JSON directly, using fallback...", e);
    }

    // 3. Fallback
    state.allQuestions = getFallbackQuestions();
    initChaptersFromData();
  }

  function initChaptersFromData() {
    state.chaptersMap = {};
    state.allQuestions.forEach(q => {
      const ch = q.chapter || "General Automobile";
      state.chaptersMap[ch] = (state.chaptersMap[ch] || 0) + 1;
    });

    if (els.totalAvailableQuestions) {
      els.totalAvailableQuestions.textContent = `${state.allQuestions.length.toLocaleString()} MCQs`;
    }
    if (els.disclaimerTotalQCount) {
      els.disclaimerTotalQCount.textContent = `${state.allQuestions.length.toLocaleString()}`;
    }
    renderChaptersSelection();
    updateLaunchSummary();
  }

  function renderChaptersSelection() {
    if (!els.chaptersListContainer) return;
    els.chaptersListContainer.innerHTML = '';
    const sortedChapters = Object.keys(state.chaptersMap).sort();

    // Select all by default
    state.config.selectedChapters = new Set(sortedChapters);

    sortedChapters.forEach(chapter => {
      const count = state.chaptersMap[chapter];
      const row = document.createElement('label');
      row.className = 'chapter-item-row selected';

      row.innerHTML = `
        <div class="chapter-label-group">
          <input type="checkbox" value="${escapeHtml(chapter)}" checked>
          <span class="chapter-name">${escapeHtml(chapter)}</span>
        </div>
        <span class="chapter-count-badge">${count} Qs</span>
      `;

      const checkbox = row.querySelector('input');
      checkbox.addEventListener('change', () => {
        if (checkbox.checked) {
          state.config.selectedChapters.add(chapter);
          row.classList.add('selected');
        } else {
          state.config.selectedChapters.delete(chapter);
          row.classList.remove('selected');
        }
        updateLaunchSummary();
      });

      els.chaptersListContainer.appendChild(row);
    });
  }

  function updateLaunchSummary() {
    const chCount = state.config.selectedChapters.size;
    const totalChapters = Object.keys(state.chaptersMap).length;

    let chText = "All 11 Chapters Included";
    if (chCount === 0) {
      chText = "No Chapter Selected ⚠️";
    } else if (chCount < totalChapters) {
      chText = `${chCount} of ${totalChapters} Chapters Selected`;
    }

    if (els.launchSummaryText) {
      els.launchSummaryText.textContent = `80 Non-Repeated Questions | 80 Minutes | ${chText}`;
    }
    if (els.btnStartExam) {
      els.btnStartExam.disabled = (chCount === 0);
    }
  }

  // =========================================================================
  // THEME MANAGEMENT (DEFAULT: DAY MODE / LIGHT)
  // =========================================================================

  function initTheme() {
    const savedTheme = localStorage.getItem('autoeng_theme') || 'light';
    document.documentElement.setAttribute('data-theme', savedTheme);
    updateThemeIcon(savedTheme);
  }

  function toggleTheme() {
    const currentTheme = document.documentElement.getAttribute('data-theme') || 'light';
    const newTheme = currentTheme === 'light' ? 'dark' : 'light';
    document.documentElement.setAttribute('data-theme', newTheme);
    localStorage.setItem('autoeng_theme', newTheme);
    updateThemeIcon(newTheme);
  }

  function updateThemeIcon(theme) {
    const icon = theme === 'dark' ? '☀️' : '🌙';
    if (els.themeToggleBtn) {
      const iconSpan = els.themeToggleBtn.querySelector('.theme-icon');
      if (iconSpan) iconSpan.textContent = icon;
    }
    if (els.examThemeToggleBtn) {
      els.examThemeToggleBtn.textContent = icon;
    }
  }

  if (els.themeToggleBtn) els.themeToggleBtn.addEventListener('click', toggleTheme);
  if (els.examThemeToggleBtn) els.examThemeToggleBtn.addEventListener('click', toggleTheme);

  // =========================================================================
  // MOBILE / TABLET PALETTE DRAWER CONTROLLER
  // =========================================================================

  function openMobilePalette() {
    if (els.palettePane) els.palettePane.classList.add('open');
    if (els.paletteOverlay) els.paletteOverlay.classList.remove('hidden');
  }

  function closeMobilePalette() {
    if (els.palettePane) els.palettePane.classList.remove('open');
    if (els.paletteOverlay) els.paletteOverlay.classList.add('hidden');
  }

  if (els.btnMobilePaletteToggle) els.btnMobilePaletteToggle.addEventListener('click', openMobilePalette);
  if (els.btnFooterPaletteToggle) els.btnFooterPaletteToggle.addEventListener('click', openMobilePalette);
  if (els.btnCloseMobilePalette) els.btnCloseMobilePalette.addEventListener('click', closeMobilePalette);
  if (els.paletteOverlay) els.paletteOverlay.addEventListener('click', closeMobilePalette);

  // Chapter bulk actions
  if (els.btnSelectAllChapters) {
    els.btnSelectAllChapters.addEventListener('click', () => {
      const checkboxes = els.chaptersListContainer.querySelectorAll('input[type="checkbox"]');
      checkboxes.forEach(cb => {
        cb.checked = true;
        cb.closest('.chapter-item-row').classList.add('selected');
        state.config.selectedChapters.add(cb.value);
      });
      updateLaunchSummary();
    });
  }

  if (els.btnClearAllChapters) {
    els.btnClearAllChapters.addEventListener('click', () => {
      const checkboxes = els.chaptersListContainer.querySelectorAll('input[type="checkbox"]');
      checkboxes.forEach(cb => {
        cb.checked = false;
        cb.closest('.chapter-item-row').classList.remove('selected');
      });
      state.config.selectedChapters.clear();
      updateLaunchSummary();
    });
  }

  // Fullscreen & Instructions
  if (els.btnFullscreenToggle) {
    els.btnFullscreenToggle.addEventListener('click', () => {
      if (!document.fullscreenElement) {
        document.documentElement.requestFullscreen().catch(() => {});
      } else if (document.exitFullscreen) {
        document.exitFullscreen();
      }
    });
  }

  if (els.btnInstructionsToggle) {
    els.btnInstructionsToggle.addEventListener('click', () => {
      if (els.instructionsModal) els.instructionsModal.classList.remove('hidden');
    });
  }
  if (els.btnCloseInstructionsModal) {
    els.btnCloseInstructionsModal.addEventListener('click', () => {
      if (els.instructionsModal) els.instructionsModal.classList.add('hidden');
    });
  }
  if (els.btnDismissInstructions) {
    els.btnDismissInstructions.addEventListener('click', () => {
      if (els.instructionsModal) els.instructionsModal.classList.add('hidden');
    });
  }

  // =========================================================================
  // GUARANTEED NON-REPEATING QUESTION SAMPLER (80 FIXED QUESTIONS)
  // =========================================================================

  function sampleNonRepeatedQuestions(pool, targetCount = 80) {
    // 1. Filter by selected chapters
    const eligible = pool.filter(q => state.config.selectedChapters.has(q.chapter));

    // 2. Partition into chapters to ensure broad representation across all domains
    const chapterBuckets = {};
    const seenTextsGlobal = new Set();
    const seenIdsGlobal = new Set();

    eligible.forEach(q => {
      if (!q || !q.question) return;
      const norm = normalizeText(q.question);
      if (seenTextsGlobal.has(norm) || seenIdsGlobal.has(q.id)) {
        return; // Filter out duplicates immediately
      }
      seenTextsGlobal.add(norm);
      seenIdsGlobal.add(q.id);

      const ch = q.chapter || "General";
      if (!chapterBuckets[ch]) {
        chapterBuckets[ch] = [];
      }
      chapterBuckets[ch].push(q);
    });

    // Shuffle each bucket
    Object.keys(chapterBuckets).forEach(ch => {
      chapterBuckets[ch].sort(() => Math.random() - 0.5);
    });

    const activeChapters = Object.keys(chapterBuckets);
    if (activeChapters.length === 0) return [];

    const selectedSet = [];
    const usedTexts = new Set();
    const usedIds = new Set();

    // Round-robin selection across chapters to maintain balanced topic coverage
    let round = 0;
    let addedInRound = true;

    while (selectedSet.length < targetCount && addedInRound) {
      addedInRound = false;
      for (const ch of activeChapters) {
        if (selectedSet.length >= targetCount) break;
        const bucket = chapterBuckets[ch];
        if (round < bucket.length) {
          const candidate = bucket[round];
          const norm = normalizeText(candidate.question);
          if (!usedTexts.has(norm) && !usedIds.has(candidate.id)) {
            usedTexts.add(norm);
            usedIds.add(candidate.id);
            selectedSet.push(candidate);
            addedInRound = true;
          }
        }
      }
      round++;
    }

    // Final shuffle so questions from different chapters are smoothly interspersed
    return selectedSet.sort(() => Math.random() - 0.5);
  }

  // =========================================================================
  // EXAM GENERATION & LIFECYCLE
  // =========================================================================

  if (els.btnStartExam) {
    els.btnStartExam.addEventListener('click', startAssessment);
  }

  function startAssessment() {
    if (state.config.selectedChapters.size === 0) {
      showToast("Please select at least one domain to begin.");
      return;
    }

    // Generate guaranteed non-repeated 80 questions
    const selectedQuestions = sampleNonRepeatedQuestions(state.allQuestions, FIXED_QUESTION_COUNT);

    if (selectedQuestions.length === 0) {
      showToast("No questions available for the selected chapters!");
      return;
    }

    const actualCount = selectedQuestions.length;

    // Reset active exam state
    state.activeExam.questions = selectedQuestions;
    state.activeExam.currentIndex = 0;
    state.activeExam.responses = {};
    state.activeExam.visited = new Set();
    state.activeExam.totalDuration = FIXED_DURATION_MINUTES * 60;
    state.activeExam.timeRemaining = state.activeExam.totalDuration;
    state.activeExam.startTime = new Date();
    state.activeExam.endTime = null;
    state.activeExam.paletteFilter = "all";

    // Initialize response state for each question
    selectedQuestions.forEach((_, idx) => {
      state.activeExam.responses[idx] = {
        selected: null,
        status: 'not-visited',
        timeSpent: 0
      };
    });

    // Mark 1st question as visited
    state.activeExam.visited.add(0);
    state.activeExam.responses[0].status = 'not-answered';

    // Switch view and render
    switchView('exam');
    startTimer();
    renderCurrentQuestion();
    renderPalette();
    updatePaletteStats();

    showToast(`80-Question Self-Test started! 100% non-repeated questions.`);
  }

  // =========================================================================
  // TIMER CONTROLLER (CONTINUOUS NON-STOP 80-MINUTE COUNTDOWN)
  // =========================================================================

  function startTimer() {
    if (state.activeExam.timerId) {
      clearInterval(state.activeExam.timerId);
    }

    updateTimerDisplay();

    state.activeExam.timerId = setInterval(() => {
      state.activeExam.timeRemaining--;

      // Increment time spent on current question
      const currIdx = state.activeExam.currentIndex;
      if (state.activeExam.responses[currIdx]) {
        state.activeExam.responses[currIdx].timeSpent = (state.activeExam.responses[currIdx].timeSpent || 0) + 1;
      }

      updateTimerDisplay();

      // Auto-submit when time expires
      if (state.activeExam.timeRemaining <= 0) {
        clearInterval(state.activeExam.timerId);
        showToast("⏰ Time is up! Submitting self-test automatically...");
        finalizeAndSubmitExam();
      }
    }, 1000);
  }

  function updateTimerDisplay() {
    if (!els.timerDigits) return;
    const sec = Math.max(0, state.activeExam.timeRemaining);
    els.timerDigits.textContent = formatTime(sec);

    if (els.timerBox) {
      els.timerBox.classList.remove('timer-warning', 'timer-danger');
      if (sec <= 60) {
        els.timerBox.classList.add('timer-danger');
      } else if (sec <= 300) {
        els.timerBox.classList.add('timer-warning');
      }
    }
  }

  // =========================================================================
  // QUESTION RENDERING & OPTION INTERACTION
  // =========================================================================

  function renderCurrentQuestion() {
    const idx = state.activeExam.currentIndex;
    const q = state.activeExam.questions[idx];
    const total = state.activeExam.questions.length;
    const resp = state.activeExam.responses[idx];

    // Meta Header
    if (els.currentQNumberBadge) {
      els.currentQNumberBadge.textContent = `Question ${String(idx + 1).padStart(2, '0')} of ${total}`;
    }
    if (els.currentQChapter) {
      els.currentQChapter.textContent = q.chapter || "Automobile Engineering";
    }
    if (els.currentQTopic) {
      els.currentQTopic.textContent = q.topic || "Core Technical";
    }
    if (els.currentQMarks) {
      els.currentQMarks.textContent = "+1.00 / -0.33";
      els.currentQMarks.title = "Marks: +1.00 for correct answer | -0.33 penalty for wrong answer";
    }

    // Question Text
    if (els.currentQuestionText) {
      els.currentQuestionText.textContent = q.question;
    }

    // Render Options A, B, C, D
    if (els.optionsContainer) {
      els.optionsContainer.innerHTML = '';
      const letters = ['A', 'B', 'C', 'D'];

      letters.forEach(letter => {
        const optionText = q.options ? q.options[letter] : '';
        if (!optionText) return;

        const card = document.createElement('div');
        card.className = 'option-card';
        if (resp && resp.selected === letter) {
          card.classList.add('selected');
        }

        card.innerHTML = `
          <div class="option-letter-badge">${letter}</div>
          <div class="option-text">${escapeHtml(optionText)}</div>
        `;

        card.addEventListener('click', () => {
          selectOption(letter);
        });

        els.optionsContainer.appendChild(card);
      });
    }

    // Explanation Box (hidden during active test)
    if (els.practiceExpBox) {
      els.practiceExpBox.classList.add('hidden');
    }

    // Navigation buttons state
    if (els.btnPrevQuestion) {
      els.btnPrevQuestion.disabled = (idx === 0);
    }
    if (els.btnSaveNext) {
      els.btnSaveNext.disabled = false;
      els.btnSaveNext.textContent = (idx === total - 1) ? "Save & Review →" : "Save & Next →";
      els.btnSaveNext.title = "Save & Next [Enter]";
    }
    if (els.btnMarkReview) els.btnMarkReview.disabled = false;
    if (els.btnClearResponse) els.btnClearResponse.disabled = false;

    highlightActivePaletteButton(idx);
  }

  function selectOption(letter) {
    const idx = state.activeExam.currentIndex;
    const resp = state.activeExam.responses[idx];

    resp.selected = letter;

    document.querySelectorAll('.option-card').forEach((card, i) => {
      const cardLetter = ['A', 'B', 'C', 'D'][i];
      if (cardLetter === letter) {
        card.classList.add('selected');
      } else {
        card.classList.remove('selected');
      }
    });
  }

  // Clear Response
  if (els.btnClearResponse) {
    els.btnClearResponse.addEventListener('click', () => {
      const idx = state.activeExam.currentIndex;
      const resp = state.activeExam.responses[idx];
      resp.selected = null;
      if (resp.status === 'answered') {
        resp.status = 'not-answered';
      } else if (resp.status === 'answered-marked') {
        resp.status = 'marked';
      }
      renderCurrentQuestion();
      renderPalette();
      updatePaletteStats();
      showToast("Selected response cleared.");
    });
  }

  // Save & Next
  if (els.btnSaveNext) {
    els.btnSaveNext.addEventListener('click', () => {
      saveCurrentQuestionAndProceed(false);
    });
  }

  // Mark for Review & Next
  if (els.btnMarkReview) {
    els.btnMarkReview.addEventListener('click', () => {
      saveCurrentQuestionAndProceed(true);
    });
  }

  function saveCurrentQuestionAndProceed(isMarkForReview) {
    const idx = state.activeExam.currentIndex;
    const total = state.activeExam.questions.length;
    const resp = state.activeExam.responses[idx];

    if (isMarkForReview) {
      resp.status = resp.selected ? 'answered-marked' : 'marked';
    } else {
      resp.status = resp.selected ? 'answered' : 'not-answered';
    }

    renderPalette();
    updatePaletteStats();

    if (idx < total - 1) {
      goToQuestion(idx + 1);
    } else {
      showToast("You have reached Question 80.");
      openSubmitModal();
    }
  }

  // Previous Question
  if (els.btnPrevQuestion) {
    els.btnPrevQuestion.addEventListener('click', () => {
      const idx = state.activeExam.currentIndex;
      if (idx > 0) {
        goToQuestion(idx - 1);
      }
    });
  }

  function goToQuestion(newIdx) {
    const currentIdx = state.activeExam.currentIndex;
    const currentResp = state.activeExam.responses[currentIdx];

    if (currentResp.status === 'not-visited') {
      currentResp.status = 'not-answered';
    }

    state.activeExam.currentIndex = newIdx;
    state.activeExam.visited.add(newIdx);

    const nextResp = state.activeExam.responses[newIdx];
    if (nextResp.status === 'not-visited') {
      nextResp.status = 'not-answered';
    }

    // Auto-close mobile drawer on selection
    closeMobilePalette();

    renderCurrentQuestion();
    renderPalette();
    updatePaletteStats();
  }

  // =========================================================================
  // QUESTION PALETTE & MONITOR (80 QUESTIONS)
  // =========================================================================

  function renderPalette() {
    if (!els.paletteGrid) return;
    els.paletteGrid.innerHTML = '';
    const total = state.activeExam.questions.length;
    const filter = state.activeExam.paletteFilter;
    const currentIdx = state.activeExam.currentIndex;

    for (let i = 0; i < total; i++) {
      const resp = state.activeExam.responses[i];
      const status = resp.status;

      let shouldShow = true;
      if (filter === 'answered' && !(status === 'answered' || status === 'answered-marked')) shouldShow = false;
      if (filter === 'unanswered' && !(status === 'not-answered' || status === 'not-visited')) shouldShow = false;
      if (filter === 'marked' && !(status === 'marked' || status === 'answered-marked')) shouldShow = false;

      if (!shouldShow) continue;

      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `palette-btn ${status}`;
      if (i === currentIdx) {
        btn.classList.add('current');
      }
      btn.textContent = String(i + 1).padStart(2, '0');
      btn.title = `Question ${i + 1} (${status})`;

      btn.addEventListener('click', () => {
        goToQuestion(i);
      });

      els.paletteGrid.appendChild(btn);
    }
  }

  function highlightActivePaletteButton(activeIdx) {
    document.querySelectorAll('.palette-btn').forEach(btn => {
      const num = parseInt(btn.textContent, 10) - 1;
      if (num === activeIdx) {
        btn.classList.add('current');
      } else {
        btn.classList.remove('current');
      }
    });
  }

  function updatePaletteStats() {
    let answered = 0;
    let notAnswered = 0;
    let marked = 0;
    let answeredMarked = 0;
    let notVisited = 0;

    const total = state.activeExam.questions.length;

    for (let i = 0; i < total; i++) {
      const s = state.activeExam.responses[i].status;
      if (s === 'answered') answered++;
      else if (s === 'not-answered') notAnswered++;
      else if (s === 'marked') marked++;
      else if (s === 'answered-marked') answeredMarked++;
      else if (s === 'not-visited') notVisited++;
    }

    if (els.statAnswered) els.statAnswered.textContent = answered;
    if (els.statNotAnswered) els.statNotAnswered.textContent = notAnswered;
    if (els.statMarked) els.statMarked.textContent = marked;
    if (els.statAnsweredMarked) els.statAnsweredMarked.textContent = answeredMarked;
    if (els.statNotVisited) els.statNotVisited.textContent = notVisited;
  }

  // Palette Filter Tabs
  els.paletteFilters.forEach(tab => {
    tab.addEventListener('click', () => {
      els.paletteFilters.forEach(t => t.classList.remove('active'));
      tab.classList.add('active');
      state.activeExam.paletteFilter = tab.dataset.filter;
      renderPalette();
    });
  });

  // =========================================================================
  // SUBMISSION & CONFIRMATION MODAL
  // =========================================================================

  if (els.btnOpenSubmitModal) els.btnOpenSubmitModal.addEventListener('click', openSubmitModal);
  if (els.btnCloseSubmitModal) els.btnCloseSubmitModal.addEventListener('click', closeSubmitModal);
  if (els.btnCancelSubmit) els.btnCancelSubmit.addEventListener('click', closeSubmitModal);
  if (els.btnFinalConfirmSubmit) {
    els.btnFinalConfirmSubmit.addEventListener('click', () => {
      closeSubmitModal();
      finalizeAndSubmitExam();
    });
  }

  function openSubmitModal() {
    closeMobilePalette();
    const total = state.activeExam.questions.length;
    let answered = 0;
    let marked = 0;
    let unanswered = 0;

    for (let i = 0; i < total; i++) {
      const r = state.activeExam.responses[i];
      if (r.status === 'answered' || r.status === 'answered-marked') {
        answered++;
      }
      if (r.status === 'marked' || r.status === 'answered-marked') {
        marked++;
      }
      if (!r.selected) {
        unanswered++;
      }
    }

    if (els.modalSumAnswered) els.modalSumAnswered.textContent = answered;
    if (els.modalSumAnsweredPct) els.modalSumAnsweredPct.textContent = `${Math.round((answered / total) * 100)}%`;

    if (els.modalSumMarked) els.modalSumMarked.textContent = marked;
    if (els.modalSumMarkedPct) els.modalSumMarkedPct.textContent = `${Math.round((marked / total) * 100)}%`;

    if (els.modalSumUnanswered) els.modalSumUnanswered.textContent = unanswered;
    if (els.modalSumUnansweredPct) els.modalSumUnansweredPct.textContent = `${Math.round((unanswered / total) * 100)}%`;

    if (els.modalSumTotal) els.modalSumTotal.textContent = total;

    if (els.unansweredWarning) {
      if (unanswered > 0) {
        els.unansweredWarning.classList.remove('hidden');
      } else {
        els.unansweredWarning.classList.add('hidden');
      }
    }

    if (els.submitConfirmModal) {
      els.submitConfirmModal.classList.remove('hidden');
    }
  }

  function closeSubmitModal() {
    if (els.submitConfirmModal) {
      els.submitConfirmModal.classList.add('hidden');
    }
  }

  // =========================================================================
  // EVALUATION & ANALYTICS (FIXED -0.33 NEGATIVE MARKING)
  // =========================================================================

  const NEGATIVE_PENALTY_PER_WRONG = 0.33;

  function finalizeAndSubmitExam() {
    if (state.activeExam.timerId) {
      clearInterval(state.activeExam.timerId);
    }
    state.activeExam.endTime = new Date();

    const questions = state.activeExam.questions;
    const responses = state.activeExam.responses;

    let correctCount = 0;
    let incorrectCount = 0;
    let skippedCount = 0;

    const chapterStats = {};

    questions.forEach((q, idx) => {
      const resp = responses[idx];
      const userChoice = resp ? resp.selected : null;
      const correctChoice = q.answer;
      const ch = q.chapter || "General";

      if (!chapterStats[ch]) {
        chapterStats[ch] = { total: 0, correct: 0, wrong: 0, skipped: 0 };
      }
      chapterStats[ch].total++;

      if (!userChoice) {
        skippedCount++;
        chapterStats[ch].skipped++;
      } else if (userChoice === correctChoice) {
        correctCount++;
        chapterStats[ch].correct++;
      } else {
        incorrectCount++;
        chapterStats[ch].wrong++;
      }
    });

    const totalQuestions = questions.length;
    const attemptedCount = correctCount + incorrectCount;
    const accuracy = attemptedCount > 0 ? ((correctCount / attemptedCount) * 100).toFixed(1) : "0.0";
    
    // Fixed -0.33 Negative Marking Penalty Calculation
    const grossScore = correctCount * 1.0;
    const totalPenalty = Number((incorrectCount * NEGATIVE_PENALTY_PER_WRONG).toFixed(2));
    const netScore = Number((grossScore - totalPenalty).toFixed(2));
    const percentage = ((netScore / totalQuestions) * 100).toFixed(1);
    const timeSpentSec = state.activeExam.totalDuration - Math.max(0, state.activeExam.timeRemaining);

    state.results = {
      totalQuestions,
      attemptedCount,
      correctCount,
      incorrectCount,
      skippedCount,
      grossScore,
      totalPenalty,
      totalScore: netScore,
      percentage,
      accuracy,
      timeSpentSec,
      chapterStats
    };

    renderResults();
    switchView('result');
  }

  function renderResults() {
    const res = state.results;
    if (!res) return;

    if (els.resExamDate) {
      els.resExamDate.textContent = new Date().toLocaleDateString('en-US', {
        month: 'short', day: 'numeric', year: 'numeric'
      });
    }

    if (els.resMarkingSchemeText) {
      els.resMarkingSchemeText.textContent = "Negative Marking (+1.00 / -0.33)";
    }

    // Qualification Status Stamp
    const pctNum = parseFloat(res.percentage);
    if (els.resBadgeStatus) {
      if (pctNum >= 75) {
        els.resBadgeStatus.className = 'stamp-badge pass';
        els.resBadgeStatus.textContent = 'EXCELLENCE / QUALIFIED';
      } else if (pctNum >= 50) {
        els.resBadgeStatus.className = 'stamp-badge pass';
        els.resBadgeStatus.textContent = 'QUALIFIED';
      } else {
        els.resBadgeStatus.className = 'stamp-badge fail';
        els.resBadgeStatus.textContent = 'NEEDS REVIEW';
      }
    }

    if (els.metricFinalScore) els.metricFinalScore.textContent = `${res.totalScore} / ${res.totalQuestions}`;
    if (els.metricScorePercent) els.metricScorePercent.textContent = `${res.percentage}% Net Aggregate Score`;
    if (els.metricAccuracy) els.metricAccuracy.textContent = `${res.accuracy}%`;
    if (els.metricTimeSpent) els.metricTimeSpent.textContent = formatHumanTime(res.timeSpentSec);
    if (els.metricTimeTotal) els.metricTimeTotal.textContent = `Allocated: ${formatHumanTime(state.activeExam.totalDuration)}`;

    if (els.chipCorrect) els.chipCorrect.textContent = `✓ ${res.correctCount} Correct (+${res.correctCount}.00)`;
    if (els.chipIncorrect) els.chipIncorrect.textContent = `✗ ${res.incorrectCount} Wrong (-${res.totalPenalty.toFixed(2)})`;
    if (els.chipSkipped) els.chipSkipped.textContent = `- ${res.skippedCount} Skipped (0.00)`;

    renderChapterAnalytics(res.chapterStats);
    state.review.currentPage = 1;
    state.review.filter = 'all';
    renderReviewQuestions();

    if (els.revCountAll) els.revCountAll.textContent = res.totalQuestions;
    if (els.revCountCorrect) els.revCountCorrect.textContent = res.correctCount;
    if (els.revCountIncorrect) els.revCountIncorrect.textContent = res.incorrectCount;
    if (els.revCountSkipped) els.revCountSkipped.textContent = res.skippedCount;
  }

  function renderChapterAnalytics(chapterStats) {
    if (!els.chapterPerformanceList) return;
    els.chapterPerformanceList.innerHTML = '';
    const chapters = Object.keys(chapterStats).sort();

    chapters.forEach(ch => {
      const stats = chapterStats[ch];
      const rawNet = (stats.correct * 1.0) - (stats.wrong * NEGATIVE_PENALTY_PER_WRONG);
      const domainNet = Number(rawNet.toFixed(2));
      const pct = stats.total > 0 ? Math.round((stats.correct / stats.total) * 100) : 0;

      let fillClass = 'fill-high';
      if (pct < 40) fillClass = 'fill-low';
      else if (pct < 70) fillClass = 'fill-mid';

      const row = document.createElement('div');
      row.className = 'chapter-perf-row';
      row.innerHTML = `
        <div class="chapter-perf-header">
          <span>${escapeHtml(ch)}</span>
          <span class="chapter-perf-score">${stats.correct} Correct · ${stats.wrong} Wrong · Net: <strong>${domainNet > 0 ? '+' : ''}${domainNet} / ${stats.total}</strong></span>
        </div>
        <div class="perf-bar-bg">
          <div class="perf-bar-fill ${fillClass}" style="width: ${pct}%"></div>
        </div>
      `;
      els.chapterPerformanceList.appendChild(row);
    });
  }

  // =========================================================================
  // 10-BY-10 PAGINATED QUESTION REVIEW CONTROLLER
  // =========================================================================

  function renderReviewQuestions() {
    if (!els.reviewQuestionsList) return;
    
    const filter = state.review.filter;
    const questions = state.activeExam.questions;
    const responses = state.activeExam.responses;

    // 1. Gather all questions matching the active filter
    const filteredList = [];
    questions.forEach((q, idx) => {
      const resp = responses[idx];
      const userChoice = resp ? resp.selected : null;
      const correctChoice = q.answer;

      let status = 'skipped';
      if (userChoice) {
        status = (userChoice === correctChoice) ? 'correct' : 'incorrect';
      }

      if (filter === 'all' || filter === status) {
        filteredList.push({ q, idx, userChoice, correctChoice, status });
      }
    });

    const totalFiltered = filteredList.length;
    const pageSize = state.review.pageSize; // 10 questions per page
    const totalPages = Math.max(1, Math.ceil(totalFiltered / pageSize));

    // Clamp current page
    if (state.review.currentPage > totalPages) state.review.currentPage = totalPages;
    if (state.review.currentPage < 1) state.review.currentPage = 1;
    const currPage = state.review.currentPage;

    const startIdx = (currPage - 1) * pageSize;
    const endIdx = Math.min(startIdx + pageSize, totalFiltered);
    const pageItems = filteredList.slice(startIdx, endIdx);

    // 2. Update Top Pagination Info
    if (els.reviewPaginationInfo) {
      if (totalFiltered === 0) {
        els.reviewPaginationInfo.textContent = 'No questions match the selected filter';
      } else {
        const startNum = String(startIdx + 1).padStart(2, '0');
        const endNum = String(endIdx).padStart(2, '0');
        els.reviewPaginationInfo.textContent = `Showing Questions ${startNum}–${endNum} of ${totalFiltered}`;
      }
    }

    // 3. Render 10-by-10 Page Buttons [01-10], [11-20], etc.
    if (els.reviewPagesList) {
      els.reviewPagesList.innerHTML = '';
      for (let p = 1; p <= totalPages; p++) {
        const pStart = String((p - 1) * pageSize + 1).padStart(2, '0');
        const pEnd = String(Math.min(p * pageSize, totalFiltered)).padStart(2, '0');
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = `pagination-page-btn ${p === currPage ? 'active' : ''}`;
        btn.textContent = totalFiltered <= 10 ? `Page ${p}` : `${pStart}–${pEnd}`;
        btn.title = `Go to Questions ${pStart}–${pEnd}`;

        btn.addEventListener('click', () => {
          state.review.currentPage = p;
          renderReviewQuestions();
          scrollReviewToTop();
        });

        els.reviewPagesList.appendChild(btn);
      }
    }

    // 4. Update Bottom Page Indicator & Next/Prev Page Buttons
    if (els.reviewPageIndicator) {
      els.reviewPageIndicator.textContent = `Page ${currPage} of ${totalPages}`;
    }
    if (els.btnReviewPrevPage) {
      els.btnReviewPrevPage.disabled = (currPage <= 1);
    }
    if (els.btnReviewNextPage) {
      els.btnReviewNextPage.disabled = (currPage >= totalPages);
    }

    // 5. Render 10 Question Cards for the Active Page
    els.reviewQuestionsList.innerHTML = '';

    if (pageItems.length === 0) {
      els.reviewQuestionsList.innerHTML = `
        <div style="text-align: center; padding: 32px; color: var(--text-muted);">
          No questions found under this filter.
        </div>
      `;
      return;
    }

    pageItems.forEach(({ q, idx, userChoice, correctChoice, status }) => {
      const card = document.createElement('div');
      card.className = `review-q-card ${status}`;

      let badgeHtml = '';
      if (status === 'correct') {
        badgeHtml = `<span class="badge badge-success">✓ Correct (+1.00 Mark)</span>`;
      } else if (status === 'incorrect') {
        badgeHtml = `<span class="badge badge-danger">✗ Incorrect (-0.33 Mark Penalty · Your answer: Option ${userChoice})</span>`;
      } else {
        badgeHtml = `<span class="badge badge-secondary">○ Skipped / Unattempted (0.00 Mark)</span>`;
      }

      const letters = ['A', 'B', 'C', 'D'];
      let optionsHtml = '';
      letters.forEach(letter => {
        const optText = q.options ? q.options[letter] : '';
        if (!optText) return;

        let optClass = 'review-opt';
        if (letter === correctChoice) {
          optClass += ' correct-answer-highlight';
        }
        if (userChoice === letter) {
          optClass += (userChoice === correctChoice) ? ' user-correct' : ' user-wrong';
        }

        optionsHtml += `
          <div class="${optClass}">
            <strong>${letter}.</strong> ${escapeHtml(optText)}
          </div>
        `;
      });

      card.innerHTML = `
        <div class="review-q-header">
          <div>
            <strong>Question ${String(idx + 1).padStart(2, '0')}</strong> &nbsp;
            <span class="badge badge-outline">${escapeHtml(q.chapter || 'Automotive')}</span>
          </div>
          <div>${badgeHtml}</div>
        </div>
        <p class="question-text">${escapeHtml(q.question)}</p>
        <div class="review-options-grid">${optionsHtml}</div>
        <div class="review-explanation">
          <strong>💡 Engineering Explanation:</strong><br>
          ${escapeHtml(q.explanation || 'Verified Automobile Engineering technical standard principle.')}
        </div>
      `;

      els.reviewQuestionsList.appendChild(card);
    });
  }

  function scrollReviewToTop() {
    const scrollContainer = document.querySelector('.review-scroll-container');
    if (scrollContainer) {
      scrollContainer.scrollTop = 0;
    }
  }

  // Previous 10 Questions Page Button
  if (els.btnReviewPrevPage) {
    els.btnReviewPrevPage.addEventListener('click', () => {
      if (state.review.currentPage > 1) {
        state.review.currentPage--;
        renderReviewQuestions();
        scrollReviewToTop();
      }
    });
  }

  // Next 10 Questions Page Button
  if (els.btnReviewNextPage) {
    els.btnReviewNextPage.addEventListener('click', () => {
      state.review.currentPage++;
      renderReviewQuestions();
      scrollReviewToTop();
    });
  }

  // Review Filter Click Handlers
  els.reviewFilterBtns.forEach(btn => {
    btn.addEventListener('click', () => {
      els.reviewFilterBtns.forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      state.review.filter = btn.dataset.filter;
      state.review.currentPage = 1; // Reset to page 1 on filter switch
      renderReviewQuestions();
      scrollReviewToTop();
    });
  });

  if (els.btnPrintResult) {
    els.btnPrintResult.addEventListener('click', () => window.print());
  }

  if (els.btnRetakeExam) {
    els.btnRetakeExam.addEventListener('click', () => switchView('welcome'));
  }

  // =========================================================================
  // KEYBOARD SHORTCUTS
  // =========================================================================

  document.addEventListener('keydown', (e) => {
    if (['INPUT', 'SELECT', 'TEXTAREA'].includes(e.target.tagName)) return;
    if (!els.examView || !els.examView.classList.contains('active')) return;

    const key = e.key.toUpperCase();

    if (['1', 'A'].includes(key)) {
      selectOption('A');
    } else if (['2', 'B'].includes(key)) {
      selectOption('B');
    } else if (['3', 'C'].includes(key)) {
      selectOption('C');
    } else if (['4', 'D'].includes(key)) {
      selectOption('D');
    } else if (key === 'ENTER' || key === 'N') {
      e.preventDefault();
      saveCurrentQuestionAndProceed(false);
    } else if (key === 'M') {
      e.preventDefault();
      saveCurrentQuestionAndProceed(true);
    } else if (key === 'P' || e.key === 'ArrowLeft') {
      const idx = state.activeExam.currentIndex;
      if (idx > 0) goToQuestion(idx - 1);
    } else if (e.key === 'ArrowRight') {
      const idx = state.activeExam.currentIndex;
      const total = state.activeExam.questions.length;
      if (idx < total - 1) goToQuestion(idx + 1);
    } else if (key === 'C') {
      if (els.btnClearResponse) els.btnClearResponse.click();
    }
  });

  // =========================================================================
  // BUILT-IN FALLBACK QUESTION SET
  // =========================================================================

  function getFallbackQuestions() {
    return [
      {
        id: "FALLBACK01",
        chapter: "IC Engines",
        topic: "Engine Classification",
        question: "In a four-stroke internal combustion engine, the crankshaft turns through how many degrees during one complete thermodynamic cycle?",
        options: {
          A: "180 degrees",
          B: "360 degrees",
          C: "720 degrees",
          D: "1080 degrees"
        },
        answer: "C",
        answer_text: "720 degrees",
        explanation: "In a 4-stroke engine, there are 4 distinct strokes (Suction, Compression, Power, Exhaust). Each stroke corresponds to 180 degrees of crankshaft rotation, giving 4 x 180 = 720 degrees."
      },
      {
        id: "FALLBACK02",
        chapter: "Transmission System",
        topic: "Clutch and Gearbox",
        question: "Which component in an automobile transmission facilitates smooth gear engagement by synchronizing the speeds of the dog clutch and gear?",
        options: {
          A: "Differential",
          B: "Synchromesh unit",
          C: "Flywheel",
          D: "Torque converter"
        },
        answer: "B",
        answer_text: "Synchromesh unit",
        explanation: "Synchromesh devices use frictional contact cones to bring meshing components to equal speeds before the dog teeth lock into engagement, preventing gear clash."
      }
    ];
  }

  // =========================================================================
  // BOOTSTRAP INITIALIZATION
  // =========================================================================

  document.addEventListener('DOMContentLoaded', () => {
    initTheme();
    loadQuestionsData();
  });

})();
