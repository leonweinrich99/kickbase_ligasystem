import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Newspaper, Trophy, TrendingUp, Flame, Clock, BarChart3, ChevronRight, CalendarRange, Megaphone, Eye, MessageCircle } from './ui/icons';
import TabPageHeader from './ui/TabPageHeader';
import { getCategoryMeta, formatArticleDate, sortArticlesByDateDesc } from './feedMeta';
import { loadAllArticleStats } from './articleEngagement';
import { markInitialDataReady } from './appLoadState';
import { fetchJsonCached } from './appPrefetch';
import newsLogo from './assets/news_logo.png';
import AdBanner from './ui/AdBanner';
import HotShotsSection from './ui/HotShotsSection';

const getArticlePath = (article) => article?.href || `/feed/${article?.slug}`;

const CategoryIcon = ({ id, size = 13 }) => {
  if (id === 'spieltag') return <Flame size={size} />;
  if (id === 'pokal') return <Trophy size={size} />;
  if (id === 'trading') return <TrendingUp size={size} />;
  if (id === 'allgemein') return <Megaphone size={size} />;
  if (id === 'weekly') return <CalendarRange size={size} />;
  return <Newspaper size={size} />;
};

const TickerTrackItems = ({ items, keyPrefix }) => (
  <div className="flex items-center shrink-0">
    {items.map((item, idx) => (
      <div
        key={`${keyPrefix}-${idx}`}
        className="shrink-0 flex items-center gap-2 pr-5 mr-5 border-r border-white/10 text-[11px] whitespace-nowrap"
      >
        {item.tag && (
          <span
            className={`text-[9px] font-bold uppercase tracking-wider px-1.5 py-0.5 rounded ${
              item.tag.startsWith('TRADER')
                ? 'bg-emerald-500/15 text-emerald-300'
                : item.positive
                  ? 'bg-white/10 text-gray-300'
                  : 'bg-[#ff5c3e]/15 text-[#ff5c3e]'
            }`}
          >
            {item.tag}
          </span>
        )}
        <span className="text-gray-300 font-medium">{item.label}</span>
        <span
          className={`font-bold tabular-nums ${
            item.positive ? 'text-emerald-400' : 'text-[#ff5c3e]'
          }`}
        >
          {item.value}
        </span>
      </div>
    ))}
  </div>
);

// Auto-scrollender UND nativ per Touch/Maus swipebarer Markt-Ticker:
// laeuft ruhig wie ein TV-Börsenticker durch, pausiert sofort beim Swipen/
// Ziehen/Scrollen und setzt nach kurzer Ruhephase exakt an der neuen Position
// nahtlos fort.
const SwipeableMarketTicker = ({ items }) => {
  const scrollerRef = useRef(null);
  const pausedRef = useRef(false);
  const visibleRef = useRef(true);
  const halfWidthRef = useRef(0);
  const resumeTimerRef = useRef(null);
  const dragRef = useRef({ active: false, startX: 0, startScrollLeft: 0 });
  const subPixelCarryRef = useRef(0);

  const pauseNow = () => {
    pausedRef.current = true;
    if (resumeTimerRef.current) {
      clearTimeout(resumeTimerRef.current);
      resumeTimerRef.current = null;
    }
  };

  const scheduleResume = (delayMs = 2200) => {
    if (resumeTimerRef.current) clearTimeout(resumeTimerRef.current);
    resumeTimerRef.current = setTimeout(() => {
      subPixelCarryRef.current = 0;
      pausedRef.current = false;
    }, delayMs);
  };

  useEffect(() => {
    const el = scrollerRef.current;
    if (!el || !items || items.length === 0) return undefined;

    const measure = () => {
      halfWidthRef.current = el.scrollWidth / 2;
    };
    measure();

    let ro = null;
    if (typeof ResizeObserver !== 'undefined') {
      ro = new ResizeObserver(measure);
      ro.observe(el);
    }

    let io = null;
    if (typeof IntersectionObserver !== 'undefined') {
      io = new IntersectionObserver(
        (entries) => {
          visibleRef.current = Boolean(entries[0]?.isIntersecting);
        },
        { threshold: 0.01 },
      );
      io.observe(el);
    }

    let rafId = 0;
    let lastTs = performance.now();
    const SPEED_PX_PER_SEC = 28;

    const tick = (now) => {
      const dt = Math.min(0.1, (now - lastTs) / 1000);
      lastTs = now;

      const halfWidth = halfWidthRef.current;
      if (halfWidth > 0 && visibleRef.current && !pausedRef.current) {
        subPixelCarryRef.current += SPEED_PX_PER_SEC * dt;
        const wholePx = Math.floor(subPixelCarryRef.current);
        if (wholePx >= 1) {
          const next = el.scrollLeft + wholePx;
          el.scrollLeft = next >= halfWidth ? next - halfWidth : next;
          subPixelCarryRef.current -= wholePx;
        }
      }
      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(rafId);
      ro?.disconnect();
      io?.disconnect();
      if (resumeTimerRef.current) clearTimeout(resumeTimerRef.current);
    };
  }, [items]);

  const handleScroll = () => {
    const el = scrollerRef.current;
    if (!el) return;
    const halfWidth = halfWidthRef.current || el.scrollWidth / 2;
    if (halfWidth > 0 && el.scrollLeft >= halfWidth) {
      el.scrollLeft -= halfWidth;
    }
  };

  const handlePointerDown = (e) => {
    if (e.pointerType !== 'mouse') return;
    const el = scrollerRef.current;
    if (!el) return;
    pauseNow();
    dragRef.current = {
      active: true,
      startX: e.clientX,
      startScrollLeft: el.scrollLeft,
    };
    el.setPointerCapture?.(e.pointerId);
  };

  const handlePointerMove = (e) => {
    if (!dragRef.current.active) return;
    const el = scrollerRef.current;
    if (!el) return;
    const dx = e.clientX - dragRef.current.startX;
    let next = dragRef.current.startScrollLeft - dx;
    const halfWidth = el.scrollWidth / 2;
    if (halfWidth > 0) {
      if (next < 0) {
        next += halfWidth;
        dragRef.current.startScrollLeft += halfWidth;
      } else if (next >= halfWidth) {
        next -= halfWidth;
        dragRef.current.startScrollLeft -= halfWidth;
      }
    }
    el.scrollLeft = next;
  };

  const endMouseDrag = () => {
    if (!dragRef.current.active) return;
    dragRef.current.active = false;
    scheduleResume(2000);
  };

  return (
    <div
      ref={scrollerRef}
      onScroll={handleScroll}
      onTouchStart={pauseNow}
      onTouchEnd={() => scheduleResume(2400)}
      onTouchCancel={() => scheduleResume(2400)}
      onMouseEnter={pauseNow}
      onMouseLeave={() => {
        dragRef.current.active = false;
        scheduleResume(1000);
      }}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={endMouseDrag}
      onPointerCancel={endMouseDrag}
      onWheel={() => {
        pauseNow();
        scheduleResume(2200);
      }}
      className="flex-1 overflow-x-auto no-scrollbar select-none cursor-grab active:cursor-grabbing touch-pan-x"
      aria-label="Markt-Ticker (wischbar)"
    >
      <div className="flex w-max py-2 pl-4">
        <TickerTrackItems items={items} keyPrefix="a" />
        <TickerTrackItems items={items} keyPrefix="b" />
      </div>
    </div>
  );
};

// Owner-Wunsch 24.11.2026: "oben drei Hauptartikel zum Swipen, dann ein
// extra Bereich fuer Spieltagsberichte/Pokal/Trading zum Durchscrollen -
// wie bei anderen News-Anbietern". HeroCarousel ersetzt die bisherige
// EINE Titelstory auf dem "Alle"-Tab durch einen horizontalen Scroll-Snap-
// Swiper mit bis zu 3 Artikeln (die als "featured" markierten - je einer
// pro Kategorie) + Punkte-Indikator darunter, wie man es aus Apple
// News/App-Store-Karussells kennt.
const HERO_AUTO_ADVANCE_MS = 5500;

const HeroCarousel = ({ articles, activeCat, articleStats = {} }) => {
  const containerRef = useRef(null);
  const scrollRef = useRef(null);
  const resumeTimerRef = useRef(null);
  const programmaticTargetRef = useRef(null);
  const [activeIndex, setActiveIndex] = useState(0);
  const [isPaused, setIsPaused] = useState(false);
  const [isVisible, setIsVisible] = useState(true);
  const [isTabVisible, setIsTabVisible] = useState(
    () => (typeof document === 'undefined' ? true : document.visibilityState === 'visible'),
  );
  const [resetTick, setResetTick] = useState(0);
  const [reducedMotion] = useState(() =>
    typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches,
  );

  // Nur automatisch weiterschalten, wenn das Karussell sichtbar im Viewport liegt
  useEffect(() => {
    const el = containerRef.current;
    if (!el || typeof IntersectionObserver === 'undefined') return undefined;
    const io = new IntersectionObserver(
      (entries) => {
        setIsVisible(Boolean(entries[0]?.isIntersecting));
      },
      { threshold: 0.35 },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  useEffect(() => {
    if (typeof document === 'undefined') return undefined;
    const onVisibility = () => setIsTabVisible(document.visibilityState === 'visible');
    document.addEventListener('visibilitychange', onVisibility);
    return () => document.removeEventListener('visibilitychange', onVisibility);
  }, []);

  useEffect(() => () => {
    if (resumeTimerRef.current) clearTimeout(resumeTimerRef.current);
  }, []);

  const pauseNow = () => {
    programmaticTargetRef.current = null;
    if (resumeTimerRef.current) {
      clearTimeout(resumeTimerRef.current);
      resumeTimerRef.current = null;
    }
    setIsPaused(true);
  };

  const scheduleResume = (delayMs = 1200) => {
    if (resumeTimerRef.current) clearTimeout(resumeTimerRef.current);
    resumeTimerRef.current = setTimeout(() => {
      resumeTimerRef.current = null;
      setIsPaused(false);
      setResetTick((t) => t + 1);
    }, delayMs);
  };

  const handleScroll = () => {
    const el = scrollRef.current;
    if (!el || el.children.length === 0) return;
    let closest = 0;
    let minDiff = Infinity;
    for (let i = 0; i < el.children.length; i += 1) {
      const diff = Math.abs(el.children[i].offsetLeft - el.scrollLeft);
      if (diff < minDiff) {
        minDiff = diff;
        closest = i;
      }
    }
    const target = programmaticTargetRef.current;
    if (target) {
      if (Date.now() < target.until && closest !== target.index) return;
      programmaticTargetRef.current = null;
    }
    setActiveIndex((prev) => (prev === closest ? prev : closest));
  };

  const goTo = (i, { fromUser = false } = {}) => {
    const el = scrollRef.current;
    const child = el?.children?.[i];
    if (!el || !child) return;
    programmaticTargetRef.current = { index: i, until: Date.now() + 700 };
    el.scrollTo({ left: child.offsetLeft, behavior: 'smooth' });
    setActiveIndex(i);
    if (fromUser) {
      setResetTick((t) => t + 1);
    }
  };

  const autoPlayActive = articles.length > 1 && !reducedMotion && !isPaused && isVisible && isTabVisible;

  useEffect(() => {
    if (!autoPlayActive) return undefined;
    const timer = setTimeout(() => {
      const nextIdx = (activeIndex + 1) % articles.length;
      goTo(nextIdx);
    }, HERO_AUTO_ADVANCE_MS);
    return () => clearTimeout(timer);
  }, [autoPlayActive, activeIndex, articles.length, resetTick]);

  if (articles.length === 0) return null;

  return (
    <div
      ref={containerRef}
      data-tour="feed-hero"
      className="mb-7"
      onMouseEnter={pauseNow}
      onMouseLeave={() => scheduleResume(600)}
    >
      <div
        ref={scrollRef}
        onScroll={handleScroll}
        onTouchStart={pauseNow}
        onTouchEnd={() => scheduleResume(1800)}
        onTouchCancel={() => scheduleResume(1800)}
        className="flex overflow-x-auto snap-x snap-mandatory no-scrollbar scroll-smooth gap-4"
      >
        {articles.map((article) => {
          const meta = getCategoryMeta(article.category);
          const isWsj = Boolean(meta.isWsj);
          return (
            <Link
              key={article.slug}
              to={getArticlePath(article)}
              state={{ fromCategory: activeCat }}
              className="shrink-0 w-full snap-center block card-surface rounded-2xl overflow-hidden hover:border-white/20 transition-all active:scale-[0.99] group"
            >
              {article.image && (
                <div className="theme-dark-locked relative aspect-[16/9] w-full overflow-hidden bg-[#0e0e10]">
                  <img
                    src={article.image}
                    alt={article.title}
                    className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-500"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/95 via-black/35 to-transparent" />
                  <span
                    className={`oct-pill absolute top-3 left-3 inline-flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider px-2.5 py-1 rounded-full border backdrop-blur-md bg-black/65 ${meta.badgeClass}`}
                  >
                    <CategoryIcon id={article.category} size={11} />
                    {meta.shortLabel}
                  </span>
                  <h2
                    className={`absolute inset-x-0 bottom-0 p-4 sm:p-5 text-lg sm:text-2xl font-bold leading-snug drop-shadow-[0_2px_8px_rgba(0,0,0,0.9)] group-hover:text-white transition-colors ${
                      isWsj ? 'font-serif text-[#f5f1e8] tracking-normal' : 'text-white tracking-tight'
                    }`}
                  >
                    {article.title}
                  </h2>
                </div>
              )}

              <div className="p-4 sm:p-5 pt-3">
                <p className="text-sm text-gray-300/90 leading-relaxed line-clamp-3">
                  {article.subtitle}
                </p>

                <div className="flex items-center gap-2 mt-3 text-[11px] text-[#8b92a5] flex-wrap">
                  <span className="tabular-nums">{formatArticleDate(article.date)}</span>
                  <span>·</span>
                  <span className="inline-flex items-center gap-1 tabular-nums">
                    <Clock size={11} />
                    {article.readTimeMin} Min.
                  </span>
                  {articleStats[article.slug]?.viewsCount > 0 && (
                    <>
                      <span>·</span>
                      <span className="inline-flex items-center gap-1 tabular-nums text-gray-300">
                        <Eye size={11} />
                        {articleStats[article.slug].viewsCount}
                      </span>
                    </>
                  )}
                  {articleStats[article.slug]?.commentsCount > 0 && (
                    <>
                      <span>·</span>
                      <span className="inline-flex items-center gap-1 tabular-nums text-gray-300">
                        <MessageCircle size={11} />
                        {articleStats[article.slug].commentsCount}
                      </span>
                    </>
                  )}
                </div>
              </div>
            </Link>
          );
        })}
      </div>

      {articles.length > 1 && (
        <div className="flex items-center justify-center gap-1.5 mt-3">
          {articles.map((a, i) => {
            const isActive = i === activeIndex;
            return (
              <button
                key={a.slug}
                type="button"
                aria-label={`Zu Artikel ${i + 1}`}
                onClick={() => goTo(i, { fromUser: true })}
                className={`oct-sm oct-bd-none relative h-1.5 rounded-full overflow-hidden transition-all cursor-pointer ${
                  isActive ? 'w-7 bg-white/25' : 'w-1.5 bg-white/25 hover:bg-white/45'
                }`}
              >
                {isActive && (
                  reducedMotion ? (
                    <span className="absolute inset-0 bg-white" />
                  ) : (
                    <span
                      key={`dot-progress-${activeIndex}-${resetTick}`}
                      className="absolute inset-0 bg-white origin-left"
                      style={{
                        animation: `hero-dot-progress ${HERO_AUTO_ADVANCE_MS}ms linear forwards`,
                        animationPlayState: autoPlayActive ? 'running' : 'paused',
                      }}
                    />
                  )
                )}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
};

// Horizontal durchscrollbares "Regal" je Kategorie unterhalb des Karussells
// (Spieltagsberichte / Pokal / The Trading Journal) - gleiches Prinzip wie
// die Themen-Reihen bei Apple News oder die "Mehr aus"-Leisten anderer
// News-Apps.
const CategoryShelf = ({ title, categoryId, articles, activeCat, accentColor, onSeeAll, articleStats = {} }) => {
  if (articles.length === 0) return null;
  return (
    <div className="mb-7">
      <div className="flex items-center justify-between mb-3">
        <h3 className="text-sm font-black uppercase tracking-wider text-white flex items-center gap-1.5">
          <CategoryIcon id={categoryId} size={14} />
          {title}
        </h3>
        <button
          type="button"
          onClick={onSeeAll}
          className="flex items-center gap-0.5 text-xs font-bold shrink-0"
          style={{ color: accentColor }}
        >
          Alle ansehen
          <ChevronRight size={14} />
        </button>
      </div>

      <div className="flex overflow-x-auto no-scrollbar gap-3 -mx-4 sm:-mx-6 px-4 sm:px-6">
        {articles.map((article) => {
          const meta = getCategoryMeta(article.category);
          const isWsj = Boolean(meta.isWsj);
          return (
            <Link
              key={article.slug}
              to={getArticlePath(article)}
              state={{ fromCategory: activeCat }}
              className="shrink-0 w-[200px] sm:w-[220px] flex flex-col card-surface rounded-2xl overflow-hidden hover:border-white/20 transition-all active:scale-[0.97] group"
            >
              {article.image && (
                <div className="theme-dark-locked relative aspect-[16/9] w-full overflow-hidden bg-[#0e0e10]">
                  <img
                    src={article.image}
                    alt={article.title}
                    loading="lazy"
                    className="w-full h-full object-cover group-hover:scale-[1.05] transition-transform duration-500"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/25 to-transparent" />
                  <h4
                    className={`absolute inset-x-0 bottom-0 p-3 text-sm font-bold leading-snug drop-shadow-[0_2px_6px_rgba(0,0,0,0.9)] ${
                      isWsj ? 'font-serif text-[#f3efe6]' : 'text-gray-100'
                    }`}
                  >
                    {article.title}
                  </h4>
                </div>
              )}
              <div className="px-3 py-2 flex items-center gap-1.5 text-[10px] text-[#8b92a5]">
                <span className="tabular-nums">{formatArticleDate(article.date)}</span>
                <span>·</span>
                <span className="inline-flex items-center gap-1 tabular-nums">
                  <Clock size={9} />
                  {article.readTimeMin} Min.
                </span>
                {articleStats[article.slug]?.viewsCount > 0 && (
                  <span className="inline-flex items-center gap-0.5 tabular-nums ml-auto text-gray-300">
                    <Eye size={9} />
                    {articleStats[article.slug].viewsCount}
                  </span>
                )}
                {articleStats[article.slug]?.commentsCount > 0 && (
                  <span className={`inline-flex items-center gap-0.5 tabular-nums text-gray-300 ${articleStats[article.slug]?.viewsCount > 0 ? '' : 'ml-auto'}`}>
                    <MessageCircle size={9} />
                    {articleStats[article.slug].commentsCount}
                  </span>
                )}
              </div>
            </Link>
          );
        })}
      </div>
    </div>
  );
};

const FeedPage = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const activeCat = searchParams.get('cat') || 'all';

  const [feedData, setFeedData] = useState(null);
  const [weeklyEditions, setWeeklyEditions] = useState([]);
  const [articleStats, setArticleStats] = useState({});
  const [liveTickerItems, setLiveTickerItems] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    let cancelled = false;
    loadAllArticleStats().then((map) => {
      if (!cancelled) setArticleStats(map);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    let cancelled = false;
    fetchJsonCached('/feed-articles.json')
      .then((json) => {
        if (!cancelled) {
          setFeedData(json);
          setLoading(false);
          markInitialDataReady();
        }
      })
      .catch(() => {
        if (!cancelled) {
          setError('Feed konnte nicht geladen werden.');
          setLoading(false);
        }
      });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    let cancelled = false;
    fetchJsonCached('/weekly-summary.json')
      .then((json) => {
        if (!cancelled && Array.isArray(json?.editions)) {
          setWeeklyEditions(
            json.editions.map((ed) => ({
              slug: ed.slug,
              href: `/feed/weekly/${ed.slug}`,
              category: 'weekly',
              date: ed.date,
              title: ed.title,
              subtitle: ed.subtitle,
              readTimeMin: ed.readTimeMin || 2,
              image: ed.image || '/feed-images/weekly-cover.svg',
            })),
          );
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    let cancelled = false;
    fetchJsonCached('/history/market-ticker.json')
      .then((json) => {
        if (!cancelled && Array.isArray(json?.items) && json.items.length > 0) {
          setLiveTickerItems(json.items);
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  const baseArticles = useMemo(() => sortArticlesByDateDesc(feedData?.articles || []), [feedData]);
  const weeklyArticles = useMemo(
    () => sortArticlesByDateDesc(weeklyEditions),
    [weeklyEditions],
  );
  const articles = useMemo(
    () => sortArticlesByDateDesc([...baseArticles, ...weeklyArticles]),
    [baseArticles, weeklyArticles],
  );
  const ticker = useMemo(
    () => (Array.isArray(liveTickerItems) && liveTickerItems.length > 0 ? liveTickerItems : feedData?.ticker || []),
    [liveTickerItems, feedData],
  );

  const filtered = useMemo(() => {
    if (activeCat === 'all') return articles;
    return articles.filter((a) => a.category === activeCat);
  }, [articles, activeCat]);

  const leadArticle = useMemo(() => {
    if (filtered.length === 0) return null;
    return filtered[0];
  }, [filtered]);

  const restArticles = useMemo(() => {
    if (!leadArticle) return [];
    return filtered.filter((a) => a.slug !== leadArticle.slug);
  }, [filtered, leadArticle]);

  // "Alle"-Tab: immer die 5 neuesten Artikel oben im Swipe-Karussell (inkl. aktuellem Weekly),
  // darunter je Kategorie ein durchscrollbares Regal mit den uebrigen Artikeln.
  const heroArticles = useMemo(
    () => articles.slice(0, 5),
    [articles],
  );

  const heroSlugs = useMemo(() => new Set(heroArticles.map((a) => a.slug)), [heroArticles]);

  const shelves = useMemo(() => {
    const byCategory = (catId) => baseArticles.filter((a) => a.category === catId && !heroSlugs.has(a.slug));
    const list = [];
    if (weeklyArticles.length > 0) {
      list.push({ id: 'weekly', title: 'Dein Weekly', articles: weeklyArticles, accentColor: '#a855f7' });
    }
    list.push(
      { id: 'spieltag', title: 'Spieltagsberichte', articles: byCategory('spieltag'), accentColor: '#ff5c3e' },
      { id: 'pokal', title: 'Pokal', articles: byCategory('pokal'), accentColor: '#f59e0b' },
      { id: 'trading', title: 'The Trading Journal', articles: byCategory('trading'), accentColor: '#10b981' },
      { id: 'allgemein', title: 'Allgemein', articles: byCategory('allgemein'), accentColor: '#38bdf8' },
    );
    return list;
  }, [baseArticles, heroSlugs, weeklyArticles]);

  const setCategory = (catId) => {
    if (catId === 'all') {
      setSearchParams({}, { replace: true });
    } else {
      setSearchParams({ cat: catId }, { replace: true });
    }
  };

  const isTradingView = activeCat === 'trading';
  const isAllgemeinView = activeCat === 'allgemein';
  const isWeeklyView = activeCat === 'weekly';

  return (
    <div className="min-h-screen bg-[#000000] text-white p-4 sm:p-10 pb-12">
      <div className="max-w-3xl mx-auto">
      {/* Ebene-1 Header - einheitlicher, overflow-sicherer TabPageHeader */}
      <TabPageHeader
        className="mb-4 sm:mb-6"
        logo={<img src={newsLogo} alt="News Logo" className="w-full h-full object-contain" />}
        eyebrow={
          isWeeklyView
            ? 'DEIN PERSÖNLICHER WOCHENBERICHT'
            : isTradingView
              ? 'MARKET DESK & ANALYSEN'
              : isAllgemeinView
                ? 'LIGASYSTEM · UPDATES & SPECIALS'
                : 'REDAKTION & ANALYSEN'
        }
        accentColor={
          isWeeklyView
            ? '#a855f7'
            : isTradingView
              ? '#10b981'
              : isAllgemeinView
                ? '#38bdf8'
                : activeCat === 'pokal'
                  ? '#f59e0b'
                  : '#ff5c3e'
        }
        title={
          isWeeklyView
            ? 'WEEKLY SUMMARY'
            : isTradingView
              ? 'THE TRADING JOURNAL'
              : isAllgemeinView
                ? 'ALLGEMEIN'
                : activeCat === 'pokal'
                  ? 'POKAL-CHRONIK'
                  : activeCat === 'spieltag'
                    ? 'SPIELTAGSBERICHTE'
                    : 'NEWSFEED'
        }
        right={feedData?.updatedAt ? (
          <div className="text-right shrink-0 pb-0.5">
            <div className="text-[9px] font-semibold uppercase tracking-widest text-[#8b92a5]">Ausgabe</div>
            <div className="text-xs font-semibold text-gray-300 tabular-nums whitespace-nowrap">
              {formatArticleDate(feedData.updatedAt.slice(0, 10))}
            </div>
          </div>
        ) : null}
      />

      {/* Wenn ueber "Alle ansehen" in eine Einzelkategorie gesprungen wurde, kompakte Rueckkehr */}
      {activeCat !== 'all' && (
        <div className="mb-4">
          <button
            type="button"
            onClick={() => setCategory('all')}
            className="oct-pill inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold border bg-white/[0.05] border-white/15 text-gray-200 hover:text-white hover:bg-white/[0.1] transition-colors cursor-pointer"
          >
            ← Alle News
          </button>
        </div>
      )}

      {/* Dauerhaft durchlaufender News-Sender-Marktticker (inkl. kompletter 26er-Trader-Rangliste) */}
      {ticker.length > 0 && (
        <div className="theme-dark-locked oct-md oct-bd-green mb-5 rounded-2xl border border-emerald-500/20 bg-[#07110d] overflow-hidden">
          {isTradingView && (
            <div className="px-4 pt-3 pb-2 border-b border-emerald-500/15 text-center">
              <div className="text-[9px] font-semibold uppercase tracking-[0.28em] text-emerald-400/80 mb-0.5">
                FINANCE · TRANSFERMARKT · MAKRO-ANALYSE
              </div>
              <div className="font-serif text-lg sm:text-xl font-bold tracking-wide text-[#f3efe6]">
                THE TRADING JOURNAL
              </div>
            </div>
          )}
          <div className="relative flex items-center h-9 feed-marquee-wrap overflow-hidden">
            {/* Festes Live-Ticker-Label links */}
            <div className="relative z-20 shrink-0 h-full flex items-center gap-1.5 pl-3 pr-3.5 bg-[#07110d] border-r border-emerald-500/20 text-[10px] font-bold uppercase tracking-wider text-emerald-400">
              <span className="relative flex h-2 w-2">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full hex-beacon bg-emerald-400 opacity-75" />
                <span className="relative inline-flex rounded-full hex-beacon h-2 w-2 bg-emerald-400" />
              </span>
              <BarChart3 size={11} />
              <span className="hidden sm:inline">Markt-Ticker</span>
            </div>

            {/* Sanfte Ein-/Ausblend-Kanten */}
            <div className="pointer-events-none absolute inset-y-0 left-[46px] sm:left-[126px] w-6 bg-gradient-to-r from-[#07110d] to-transparent z-10" />
            <div className="pointer-events-none absolute inset-y-0 right-0 w-8 bg-gradient-to-l from-[#07110d] to-transparent z-10" />

            {/* Nahtlos endlos durchlaufende UND per Touch/Maus wischbare Ticker-Spur */}
            <SwipeableMarketTicker items={ticker} />
          </div>
        </div>
      )}

      {loading && (
        <div className="space-y-4">
          <div className="h-72 rounded-2xl card-surface animate-pulse" />
          <div className="h-56 rounded-2xl card-surface animate-pulse" />
          <div className="h-56 rounded-2xl card-surface animate-pulse" />
        </div>
      )}

      {error && (
        <div className="card-surface rounded-2xl p-5 text-sm text-red-400">
          {error}
        </div>
      )}

      {!loading && !error && activeCat === 'all' && (
        <div>
          <HeroCarousel articles={heroArticles} activeCat={activeCat} articleStats={articleStats} />

          {/* Werbe-Easter-Egg als native "Anzeige" zwischen Karussell und
              Regalen (Owner-Wunsch 24.11.2026). */}
          <div className="mb-7">
            <AdBanner />
          </div>

          {shelves.map((shelf) => (
            <CategoryShelf
              key={shelf.id}
              title={shelf.title}
              categoryId={shelf.id}
              articles={shelf.articles}
              activeCat={activeCat}
              accentColor={shelf.accentColor}
              articleStats={articleStats}
              onSeeAll={() => setCategory(shelf.id)}
            />
          ))}

          <HotShotsSection />
        </div>
      )}

      {!loading && !error && activeCat !== 'all' && leadArticle && (
        <div className="space-y-4">
          {/* Titelstory: Grosses Bild + klare Headline + kurzer Teaser (ohne Schnickschnack) */}
          {(() => {
            const meta = getCategoryMeta(leadArticle.category);
            const isWsj = Boolean(meta.isWsj);
            return (
              <Link
                to={getArticlePath(leadArticle)}
                state={{ fromCategory: activeCat }}
                className="block card-surface rounded-2xl overflow-hidden hover:border-white/20 transition-all active:scale-[0.99] group"
              >
                {leadArticle.image && (
                  <div className="theme-dark-locked relative aspect-[16/9] w-full overflow-hidden bg-[#0e0e10]">
                    <img
                      src={leadArticle.image}
                      alt={leadArticle.title}
                      className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-500"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-black/95 via-black/35 to-transparent" />
                    <span
                      className={`absolute top-3 left-3 inline-flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider px-2.5 py-1 rounded-full border backdrop-blur-md bg-black/65 ${meta.badgeClass}`}
                    >
                      <CategoryIcon id={leadArticle.category} size={11} />
                      {meta.shortLabel}
                    </span>
                    {/* Headline ueberdeckt leicht den unteren Bildrand statt
                        erst darunter zu stehen (Owner-Wunsch 24.11.2026). */}
                    <h2
                      className={`absolute inset-x-0 bottom-0 p-4 sm:p-5 text-lg sm:text-2xl font-bold leading-snug drop-shadow-[0_2px_8px_rgba(0,0,0,0.9)] group-hover:text-white transition-colors ${
                        isWsj ? 'font-serif text-[#f5f1e8] tracking-normal' : 'text-white tracking-tight'
                      }`}
                    >
                      {leadArticle.title}
                    </h2>
                  </div>
                )}

                <div className="p-4 sm:p-5 pt-3">
                  <p className="text-sm text-gray-300/90 leading-relaxed line-clamp-3">
                    {leadArticle.subtitle}
                  </p>

                  <div className="flex items-center gap-2 mt-3 text-[11px] text-[#8b92a5]">
                    <span className="tabular-nums">{formatArticleDate(leadArticle.date)}</span>
                    <span>·</span>
                    <span className="inline-flex items-center gap-1 tabular-nums">
                      <Clock size={11} />
                      {leadArticle.readTimeMin} Min.
                    </span>
                  </div>
                </div>
              </Link>
            );
          })()}

          {/* Weitere Artikel: cleanes Karten-Layout mit Bild, Headline & kurzem Text */}
          {restArticles.length > 0 && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1">
              {restArticles.map((article) => {
                const meta = getCategoryMeta(article.category);
                const isWsj = Boolean(meta.isWsj);
                return (
                  <Link
                    key={article.slug}
                    to={getArticlePath(article)}
                    state={{ fromCategory: activeCat }}
                    className="flex flex-col card-surface rounded-2xl overflow-hidden hover:border-white/20 transition-all active:scale-[0.99] group"
                  >
                    {article.image && (
                      <div className="theme-dark-locked relative aspect-[16/9] w-full overflow-hidden bg-[#0e0e10]">
                        <img
                          src={article.image}
                          alt={article.title}
                          loading="lazy"
                          className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-500"
                        />
                        <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/30 to-transparent" />
                        <span
                          className={`absolute top-2.5 left-2.5 inline-flex items-center gap-1 text-[9px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full border backdrop-blur-md bg-black/65 ${meta.badgeClass}`}
                        >
                          <CategoryIcon id={article.category} size={10} />
                          {meta.shortLabel}
                        </span>
                        {/* Headline ueberdeckt leicht den unteren Bildrand
                            statt erst darunter zu stehen (Owner-Wunsch
                            24.11.2026). */}
                        <h3
                          className={`absolute inset-x-0 bottom-0 p-4 text-base font-bold leading-snug drop-shadow-[0_2px_6px_rgba(0,0,0,0.9)] group-hover:text-white transition-colors ${
                            isWsj ? 'font-serif text-[#f3efe6]' : 'text-gray-100'
                          }`}
                        >
                          {article.title}
                        </h3>
                      </div>
                    )}

                    <div className="p-4 pt-3 flex-1 flex flex-col justify-between">
                      <p className="text-xs text-[#a1a8b8] leading-relaxed line-clamp-2">
                        {article.subtitle}
                      </p>

                      <div className="flex items-center gap-2 mt-3 text-[11px] text-[#8b92a5]">
                        <span className="tabular-nums">{formatArticleDate(article.date)}</span>
                        <span>·</span>
                        <span className="inline-flex items-center gap-1 tabular-nums">
                          <Clock size={10} />
                          {article.readTimeMin} Min.
                        </span>
                      </div>
                    </div>
                  </Link>
                );
              })}
            </div>
          )}

          {isTradingView && <HotShotsSection />}
        </div>
      )}
      </div>
    </div>
  );
};

export default FeedPage;
