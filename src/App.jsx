import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import Lenis from "lenis";
import { useEffect, useMemo, useRef, useState } from "react";
import "./App.css";

const FEATURED_FONTS = [
  {
    family: "Caveat",
    category: "handwriting",
    variants: ["regular", "500", "600", "700"],
    note: "Loose, expressive, and full of feeling",
  },
  {
    family: "Permanent Marker",
    category: "handwriting",
    variants: ["regular"],
    note: "Bold, rough, and full of attitude",
  },
  {
    family: "Parisienne",
    category: "handwriting",
    variants: ["regular"],
    note: "Playful, nostalgic, and full of charm",
  },
];

const API_KEY = import.meta.env.VITE_GOOGLE_FONT_API_KEY;
const SCENE_THEMES = ["botanical", "ink", "paper", "petal"];

function getFontTheme(font) {
  const family = font.family.toLowerCase();
  if (/marker|brush|graffiti/.test(family)) return "ink";
  if (
    font.category === "serif" ||
    /bodoni|garamond|playfair|cormorant/.test(family)
  )
    return "paper";
  if (font.category === "handwriting" || /script|cursive/.test(family))
    return "botanical";
  return "petal";
}

function getNextTheme(font, currentTheme) {
  const preferredTheme = getFontTheme(font);
  if (preferredTheme !== currentTheme) return preferredTheme;

  const currentIndex = SCENE_THEMES.indexOf(currentTheme);
  return SCENE_THEMES[(currentIndex + 1) % SCENE_THEMES.length];
}

function ArrowIcon({ direction }) {
  return (
    <svg
      aria-hidden="true"
      width="18"
      height="18"
      viewBox="0 0 18 18"
      fill="none"
    >
      <path
        d={
          direction === "left"
            ? "M10.75 4.5 6.25 9l4.5 4.5"
            : "m7.25 4.5 4.5 4.5-4.5 4.5"
        }
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function SearchIcon() {
  return (
    <svg
      aria-hidden="true"
      width="17"
      height="17"
      viewBox="0 0 17 17"
      fill="none"
    >
      <circle
        cx="7.5"
        cy="7.5"
        r="4.75"
        stroke="currentColor"
        strokeWidth="1.4"
      />
      <path
        d="m11 11 3.25 3.25"
        stroke="currentColor"
        strokeWidth="1.4"
        strokeLinecap="round"
      />
    </svg>
  );
}

function App() {
  const [fonts, setFonts] = useState(FEATURED_FONTS);
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [sceneTheme, setSceneTheme] = useState(getFontTheme(FEATURED_FONTS[0]));
  const [query, setQuery] = useState("");
  const [pickerOpen, setPickerOpen] = useState(false);
  const [fontsLoading, setFontsLoading] = useState(Boolean(API_KEY));
  const [fontsError, setFontsError] = useState(
    API_KEY
      ? ""
      : "Add VITE_GOOGLE_FONT_API_KEY to load the full font library.",
  );
  const searchTriggerRef = useRef(null);
  const pickerSearchRef = useRef(null);
  const pickerDialogRef = useRef(null);
  const prefersReducedMotion = useReducedMotion();
  const selectedFont = fonts[selectedIndex] ?? FEATURED_FONTS[0];

  const filteredFonts = useMemo(() => {
    const normalizedQuery = query.trim().toLowerCase();
    if (!normalizedQuery) return fonts.slice(0, 24);
    return fonts
      .filter((font) => font.family.toLowerCase().includes(normalizedQuery))
      .slice(0, 24);
  }, [fonts, query]);

  const selectFont = (index) => {
    const font = fonts[index];
    if (!font || index === selectedIndex) return;
    setSelectedIndex(index);
    setSceneTheme((current) => getNextTheme(font, current));
  };

  const moveSlide = (direction) => {
    selectFont((selectedIndex + direction + fonts.length) % fonts.length);
  };

  const chooseFont = (font) => {
    const index = fonts.findIndex((item) => item.family === font.family);
    if (index >= 0) selectFont(index);
  };

  const handleDialogKeyDown = (event) => {
    if (event.key !== "Tab") return;

    const focusable = pickerDialogRef.current?.querySelectorAll(
      "button:not([disabled]), input:not([disabled])",
    );
    if (!focusable?.length) return;

    const first = focusable[0];
    const last = focusable[focusable.length - 1];
    if (event.shiftKey && event.target === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && event.target === last) {
      event.preventDefault();
      first.focus();
    }
  };

  useEffect(() => {
    if (prefersReducedMotion) return undefined;

    const lenis = new Lenis({ duration: 1.1, smoothWheel: true });
    let frameId;
    const animate = (time) => {
      lenis.raf(time);
      frameId = requestAnimationFrame(animate);
    };

    frameId = requestAnimationFrame(animate);
    return () => {
      cancelAnimationFrame(frameId);
      lenis.destroy();
    };
  }, [prefersReducedMotion]);

  useEffect(() => {
    if (!API_KEY) return undefined;

    const controller = new AbortController();
    const loadFonts = async () => {
      try {
        const response = await fetch(
          `https://www.googleapis.com/webfonts/v1/webfonts?sort=popularity&key=${encodeURIComponent(API_KEY)}`,
          { signal: controller.signal },
        );
        if (!response.ok) {
          throw new Error(`Google Fonts returned ${response.status}`);
        }

        const data = await response.json();
        if (!Array.isArray(data.items)) {
          throw new Error("Google Fonts returned an unexpected response.");
        }

        const featuredNames = new Set(
          FEATURED_FONTS.map((font) => font.family),
        );
        const library = data.items
          .filter((font) => !featuredNames.has(font.family))
          .map((font) => ({
            family: font.family,
            category: font.category,
            variants: font.variants,
            note: `${font.category} · Google Fonts`,
          }));
        setFonts([...FEATURED_FONTS, ...library]);
        setFontsError("");
      } catch (error) {
        if (error.name !== "AbortError") {
          setFontsError(
            "The font library could not be loaded. Featured fonts are still available.",
          );
        }
      } finally {
        if (!controller.signal.aborted) setFontsLoading(false);
      }
    };

    loadFonts();
    return () => controller.abort();
  }, []);

  useEffect(() => {
    if (!selectedFont) return undefined;

    const family = encodeURIComponent(selectedFont.family).replace(/%20/g, "+");
    const link = document.createElement("link");
    link.rel = "stylesheet";
    link.href = `https://fonts.googleapis.com/css2?family=${family}&display=swap`;
    document.head.appendChild(link);
    return () => link.remove();
  }, [selectedFont]);

  useEffect(() => {
    if (!pickerOpen || !filteredFonts.length) return undefined;

    const familyParams = filteredFonts
      .slice(0, 16)
      .map(
        (font) =>
          `family=${encodeURIComponent(font.family).replace(/%20/g, "+")}`,
      )
      .join("&");
    const link = document.createElement("link");
    link.rel = "stylesheet";
    link.href = `https://fonts.googleapis.com/css2?${familyParams}&display=swap`;
    document.head.appendChild(link);
    return () => link.remove();
  }, [filteredFonts, pickerOpen]);

  useEffect(() => {
    if (!pickerOpen) return undefined;

    const previousOverflow = document.body.style.overflow;
    const previouslyFocused = document.activeElement;
    document.body.style.overflow = "hidden";
    pickerSearchRef.current?.focus();
    return () => {
      document.body.style.overflow = previousOverflow;
      if (previouslyFocused instanceof HTMLElement) previouslyFocused.focus();
    };
  }, [pickerOpen]);

  useEffect(() => {
    const handleKeyDown = (event) => {
      if (event.key === "Escape" && pickerOpen) {
        setPickerOpen(false);
        return;
      }

      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setPickerOpen(true);
        return;
      }
      if (pickerOpen) return;
      if (event.altKey || event.ctrlKey || event.metaKey) return;
      if (
        event.target instanceof HTMLElement &&
        ["INPUT", "TEXTAREA"].includes(event.target.tagName)
      )
        return;

      if (event.key === "ArrowRight") {
        event.preventDefault();
        const nextIndex = (selectedIndex + 1) % fonts.length;
        setSelectedIndex(nextIndex);
        setSceneTheme((current) => getNextTheme(fonts[nextIndex], current));
      } else if (event.key === "ArrowLeft") {
        event.preventDefault();
        const nextIndex = (selectedIndex - 1 + fonts.length) % fonts.length;
        setSelectedIndex(nextIndex);
        setSceneTheme((current) => getNextTheme(fonts[nextIndex], current));
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [fonts, pickerOpen, selectedIndex]);

  return (
    <main className="font-app">
      <AnimatePresence initial={false}>
        <motion.img
          key={sceneTheme}
          className="showcase-art"
          src={`/font-art/${sceneTheme}.svg`}
          alt=""
          aria-hidden="true"
          initial={prefersReducedMotion ? false : { opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: prefersReducedMotion ? 0 : 0.8 }}
        />
      </AnimatePresence>

      <header className="topline">
        <div className="wordmark" aria-label="Fonty font showcase">
          <span className="wordmark-mark" aria-hidden="true">
            f.
          </span>
          <span>fonty</span>
        </div>
        <p className="topline-note">A little space for type</p>
        <span className="topline-edition">BALBHEJI </span>
      </header>

      <div className="search-wrap">
        <button
          ref={searchTriggerRef}
          className="search-bar"
          type="button"
          aria-label="Open font library"
          aria-haspopup="dialog"
          onClick={() => setPickerOpen(true)}
        >
          <span className="search-symbol">
            <SearchIcon />
          </span>
          <span className="search-placeholder">Find a font to fall for...</span>
          <span className="search-shortcut" aria-hidden="true">
            Ctrl K
          </span>
        </button>
      </div>

      <section
        className={`showcase showcase-${sceneTheme}`}
        aria-label="Font specimen"
      >
        <div className="ambient ambient-one" aria-hidden="true" />
        <div className="ambient ambient-two" aria-hidden="true" />
        <div className="ambient ambient-three" aria-hidden="true" />
        <div className="grain" aria-hidden="true" />

        <button
          className="slide-arrow slide-arrow-left"
          type="button"
          aria-label="Show previous font"
          onClick={() => moveSlide(-1)}
        >
          <ArrowIcon direction="left" />
        </button>
        <button
          className="slide-arrow slide-arrow-right"
          type="button"
          aria-label="Show next font"
          onClick={() => moveSlide(1)}
        >
          <ArrowIcon direction="right" />
        </button>

        <AnimatePresence mode="wait" initial={false}>
          <motion.article
            key={selectedFont.family}
            className="specimen"
            initial={
              prefersReducedMotion
                ? false
                : { opacity: 0, y: 18, filter: "blur(8px)" }
            }
            animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
            exit={
              prefersReducedMotion
                ? { opacity: 0 }
                : { opacity: 0, y: -14, filter: "blur(8px)" }
            }
            transition={{
              duration: prefersReducedMotion ? 0 : 0.55,
              ease: [0.22, 1, 0.36, 1],
            }}
          >
            <div className="specimen-number">
              NO. <span>{String(selectedIndex + 1).padStart(2, "0")}</span>
            </div>
            <h1
              className="specimen-name"
              style={{ fontFamily: `"${selectedFont.family}", cursive` }}
            >
              {selectedFont.family}
            </h1>
            <div className="specimen-caption">
              <span className="caption-slash" aria-hidden="true">
                /
              </span>
              <p>{selectedFont.note}</p>
              <span className="caption-slash" aria-hidden="true">
                /
              </span>
            </div>
          </motion.article>
        </AnimatePresence>

        <div className="slide-counter" aria-live="polite">
          <span>{String(selectedIndex + 1).padStart(2, "0")}</span>
          <i aria-hidden="true" />
          <span>{String(fonts.length).padStart(2, "0")}</span>
        </div>
        <p className="stage-note">A SPECIMEN FOR THE CURIOUS</p>
      </section>

      <footer className="bottomline">
        <div className="font-detail">
          <span className="detail-label">CURRENTLY IN LOVE WITH</span>
          <span className="detail-family">{selectedFont.family}</span>
          <span className="detail-category">{selectedFont.category}</span>
        </div>
        {/* <p className="keyboard-hint"><kbd>←</kbd><kbd>→</kbd> TO WANDER</p>
        <div className="pagination" aria-label="Font navigation">
          <button type="button" aria-label="Previous font" onClick={() => moveSlide(-1)}>
            <ArrowIcon direction="left" />
          </button>
          <span>{String(selectedIndex + 1).padStart(2, '0')} <i>/</i> {String(fonts.length).padStart(2, '0')}</span>
          <button type="button" aria-label="Next font" onClick={() => moveSlide(1)}>
            <ArrowIcon direction="right" />
          </button>
        </div> */}
      </footer>

      <AnimatePresence>
        {pickerOpen && (
          <motion.div
            className="picker-backdrop"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: prefersReducedMotion ? 0 : 0.2 }}
            onMouseDown={(event) => {
              if (event.target === event.currentTarget) setPickerOpen(false);
            }}
          >
            <motion.section
              ref={pickerDialogRef}
              className="font-picker"
              role="dialog"
              aria-modal="true"
              aria-labelledby="picker-title"
              onKeyDown={handleDialogKeyDown}
              initial={
                prefersReducedMotion
                  ? false
                  : { opacity: 0, y: 18, scale: 0.98 }
              }
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={
                prefersReducedMotion
                  ? { opacity: 0 }
                  : { opacity: 0, y: 12, scale: 0.99 }
              }
              transition={{
                duration: prefersReducedMotion ? 0 : 0.28,
                ease: [0.22, 1, 0.36, 1],
              }}
            >
              <div className="picker-heading">
                <div>
                  <span className="picker-eyebrow">
                    FONT LIBRARY <i>·</i> {fonts.length.toLocaleString()} FONTS
                  </span>
                  <h2 id="picker-title">Find your next favorite.</h2>
                  <p>Pick a typeface to see it come to life.</p>
                </div>
                <button
                  type="button"
                  className="picker-close"
                  aria-label="Close font library"
                  onClick={() => setPickerOpen(false)}
                >
                  <span aria-hidden="true">×</span>
                </button>
              </div>

              <label className="picker-search">
                <SearchIcon />
                <span className="visually-hidden">Search the font library</span>
                <input
                  ref={pickerSearchRef}
                  aria-label="Search the font library"
                  type="search"
                  value={query}
                  placeholder="Search by name or style..."
                  autoComplete="off"
                  onChange={(event) => setQuery(event.target.value)}
                />
                <kbd>ESC</kbd>
              </label>

              <div className="picker-content">
                <section
                  className="picker-font-list"
                  aria-label="Available fonts"
                >
                  <div className="picker-list-heading">
                    <span>
                      {query ? "SEARCH RESULTS" : "POPULAR RIGHT NOW"}
                    </span>
                    <span>
                      {fontsLoading
                        ? "LOADING..."
                        : `${filteredFonts.length} SHOWN`}
                    </span>
                  </div>
                  {filteredFonts.length ? (
                    <ul>
                      {filteredFonts.map((font) => {
                        const isSelected = font.family === selectedFont.family;
                        return (
                          <li key={font.family}>
                            <button
                              className={`picker-font-option ${isSelected ? "is-selected" : ""}`}
                              type="button"
                              aria-pressed={isSelected}
                              onClick={() => chooseFont(font)}
                            >
                              <span
                                className="picker-font-sample"
                                style={{
                                  fontFamily: `"${font.family}", sans-serif`,
                                }}
                                aria-hidden="true"
                              >
                                Aa
                              </span>
                              <span className="picker-font-copy">
                                <span className="picker-font-name">
                                  {font.family}
                                </span>
                                <span className="picker-font-category">
                                  {font.category}
                                </span>
                              </span>
                              <span
                                className="picker-font-check"
                                aria-hidden="true"
                              >
                                {isSelected ? "✓" : "↗"}
                              </span>
                            </button>
                          </li>
                        );
                      })}
                    </ul>
                  ) : (
                    <p className="picker-empty">
                      No fonts found. Try a different search.
                    </p>
                  )}
                  {fontsError && (
                    <p className="picker-error" role="status">
                      {fontsError}
                    </p>
                  )}
                </section>

                <aside
                  className={`picker-preview showcase-${sceneTheme}`}
                  aria-label="Live font preview"
                >
                  <AnimatePresence mode="wait" initial={false}>
                    <motion.div
                      key={selectedFont.family}
                      className="picker-preview-content"
                      initial={
                        prefersReducedMotion ? false : { opacity: 0, y: 8 }
                      }
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -8 }}
                      transition={{ duration: prefersReducedMotion ? 0 : 0.2 }}
                    >
                      <img
                        className="picker-preview-art"
                        src={`/font-art/${sceneTheme}.svg`}
                        alt=""
                      />
                      <div className="preview-text">
                        <span className="preview-eyebrow">
                          LIVE PREVIEW <i>·</i> NO.{" "}
                          {String(selectedIndex + 1).padStart(2, "0")}
                        </span>
                        <p
                          className="preview-family"
                          style={{
                            fontFamily: `"${selectedFont.family}", cursive`,
                          }}
                        >
                          {selectedFont.family}
                        </p>
                        <p
                          className="preview-sentence"
                          style={{
                            fontFamily: `"${selectedFont.family}", cursive`,
                          }}
                        >
                          The quick brown fox jumps over the lazy dog.
                        </p>
                      </div>
                      <span className="preview-category">
                        {selectedFont.category}
                      </span>
                    </motion.div>
                  </AnimatePresence>
                  <div className="preview-action">
                    <button type="button" onClick={() => setPickerOpen(false)}>
                      Use {selectedFont.family}
                      <span aria-hidden="true">↗</span>
                    </button>
                  </div>
                </aside>
              </div>
            </motion.section>
          </motion.div>
        )}
      </AnimatePresence>
    </main>
  );
}

export default App;
