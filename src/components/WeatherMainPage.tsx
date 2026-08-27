import React, { useState, useEffect, useMemo } from 'react';
import {
  CloudRain,
  Sun,
  Moon,
  Flame,
  Snowflake,
  MapPin,
  Sparkles,
  ShieldCheck,
  ArrowRight,
  Clock,
  Coffee,
  Building2,
  Landmark,
  Utensils,
  ShoppingBag,
  Navigation,
  RefreshCw,
  SlidersHorizontal,
  ChevronRight,
  ExternalLink,
  Phone,
  Umbrella,
  Compass,
  AlertCircle,
  Info,
  Key,
  Database,
  CheckCircle2,
  X,
  Search,
  Heart,
  FolderHeart,
  Bookmark,
  Layers,
  Star,
  TreePine,
  AlertTriangle,
} from 'lucide-react';
import {
  WeatherCondition,
  WeatherThemeMode,
  TourItem,
  ContentTypeId,
  PlanBCourse,
  Coordinates,
  TourismSourceType,
} from '../types/weatherTour';
import {
  mapWeatherToTourFilter,
  CONTENT_TYPE_LABELS,
} from '../services/situationEngine';
import {
  DEFAULT_COORDINATES,
  fetchCurrentWeather,
  getFallbackImage,
  getStoredApiKeys,
} from '../services/weatherTourService';
import {
  fetchHybridTourismSpots,
  searchHybridTourismSpots,
} from '../services/hybridTourismService';
import { generatePlanBCourse } from '../services/planBEngine';
import {
  getAccumulatedSpots,
  getFavoriteSpotIds,
  savePlanBCourse,
  toggleFavoriteSpot,
} from '../services/tourismArchiveService';
import ApiKeyModal from './ApiKeyModal';
import LocationSelectModal from './LocationSelectModal';
import TourDetailModal from './TourDetailModal';
import TourismArchiveView from './TourismArchiveView';

export default function WeatherMainPage() {
  // 0. 화면 모드 ('curation' | 'archive')
  const [currentView, setCurrentView] = useState<'curation' | 'archive'>('curation');

  // 1. 상태 관리
  const [coords, setCoords] = useState<Coordinates>(DEFAULT_COORDINATES);
  const [locationStatus, setLocationStatus] = useState<'gps' | 'preset' | 'custom' | 'fallback'>('loading' as any);
  const [loading, setLoading] = useState<boolean>(true);
  const [isRefreshing, setIsRefreshing] = useState<boolean>(false);

  // 하이브리드 소스 카운트 & 활성 출처
  const [sourceCounts, setSourceCounts] = useState<{
    tourapi: number;
    kakao: number;
    culture: number;
    forest: number;
    curated: number;
  }>({
    tourapi: 0,
    kakao: 0,
    culture: 0,
    forest: 0,
    curated: 0,
  });
  const [activeSources, setActiveSources] = useState<string[]>([]);

  // 하이브리드 출처 필터 ('ALL' | 'tourapi' | 'kakao' | 'culture' | 'forest')
  const [selectedSourceFilter, setSelectedSourceFilter] = useState<'ALL' | TourismSourceType>('ALL');

  // 키워드 실시간 관광지 검색
  const [keywordQuery, setKeywordQuery] = useState('');
  const [isSearchingKeyword, setIsSearchingKeyword] = useState(false);
  const [keywordSearchResults, setKeywordSearchResults] = useState<TourItem[] | null>(null);

  // 모달 상태
  const [isApiKeyModalOpen, setIsApiKeyModalOpen] = useState<boolean>(false);
  const [isLocationModalOpen, setIsLocationModalOpen] = useState<boolean>(false);
  const [selectedTourItem, setSelectedTourItem] = useState<TourItem | null>(null);

  // 축적 데이터 카운터
  const [accumulatedCount, setAccumulatedCount] = useState<number>(0);
  const [favoriteSpotIds, setFavoriteSpotIds] = useState<Set<string>>(new Set());

  // 날씨 데이터 & 시뮬레이션 상태
  const [weather, setWeather] = useState<WeatherCondition>({
    t1h: 22.0,
    rn1: 0,
    pty: 0,
    reh: 55,
    wsd: 1.5,
    hour: new Date().getHours(),
    isNight: new Date().getHours() >= 19 || new Date().getHours() < 6,
  });

  const [simulatedPty, setSimulatedPty] = useState<number | null>(null);
  const [simulatedTemp, setSimulatedTemp] = useState<number | null>(null);
  const [simulatedNight, setSimulatedNight] = useState<boolean | null>(null);

  // 관광지 목록 & 선택된 카테고리 필터
  const [tourSpots, setTourSpots] = useState<TourItem[]>([]);
  const [selectedContentType, setSelectedContentType] = useState<string>('ALL');

  // 플랜 B 모달 열림 여부 & 저장 상태
  const [isPlanBModalOpen, setIsPlanBModalOpen] = useState<boolean>(false);
  const [isPlanBSaved, setIsPlanBSaved] = useState<boolean>(false);

  // 2. 현재 활성화된 기상 조건 계산 (시뮬레이터 오버라이드 반영)
  const activeWeather: WeatherCondition = useMemo(() => {
    const pty = simulatedPty !== null ? simulatedPty : weather.pty;
    const t1h = simulatedTemp !== null ? simulatedTemp : weather.t1h;
    const isNight = simulatedNight !== null ? simulatedNight : weather.isNight;
    return {
      ...weather,
      pty,
      t1h,
      isNight,
    };
  }, [weather, simulatedPty, simulatedTemp, simulatedNight]);

  // 3. 상황 매핑 엔진 실행
  const situation = useMemo(() => {
    return mapWeatherToTourFilter({
      pty: activeWeather.pty,
      t1h: activeWeather.t1h,
      hour: activeWeather.hour,
      isNight: activeWeather.isNight,
    });
  }, [activeWeather]);

  // 위치 변경 및 일반 안내 토스트 상태
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const showToast = (message: string) => {
    setToastMessage(message);
    setTimeout(() => {
      setToastMessage(null);
    }, 4000);
  };

  const refreshArchiveStats = () => {
    setAccumulatedCount(getAccumulatedSpots().length);
    setFavoriteSpotIds(getFavoriteSpotIds());
  };

  // 4. GPS 위치 획득
  const acquireGpsLocation = () => {
    if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          const gpsCoords: Coordinates = {
            latitude: pos.coords.latitude,
            longitude: pos.coords.longitude,
            addressName: '현재 실시간 GPS 위치',
          };
          setCoords(gpsCoords);
          setLocationStatus('gps');
          loadData(gpsCoords);
          showToast('실시간 GPS 위치로 설정되었습니다.');
        },
        (err) => {
          console.warn('GPS 접근 권한 제한 또는 에러, 기본 좌표로 전환합니다:', err.message);
          setCoords(DEFAULT_COORDINATES);
          setLocationStatus('fallback');
          loadData(DEFAULT_COORDINATES);
        },
        { timeout: 8000, enableHighAccuracy: true }
      );
    } else {
      setCoords(DEFAULT_COORDINATES);
      setLocationStatus('fallback');
      loadData(DEFAULT_COORDINATES);
    }
  };

  useEffect(() => {
    acquireGpsLocation();
    refreshArchiveStats();
  }, []);

  // 5. 날씨 및 하이브리드 다중 공공데이터 로드 (TourAPI + Kakao + Culture + Forest/KNPS)
  const loadData = async (targetCoords?: Coordinates) => {
    const activeCoords = targetCoords || coords;
    setIsRefreshing(true);
    try {
      const weatherRes = await fetchCurrentWeather(activeCoords);
      setWeather(weatherRes.data);

      const hybridRes = await fetchHybridTourismSpots({
        coords: activeCoords,
        weather: weatherRes.data,
        sourceFilter: selectedSourceFilter,
        radiusMeter: 6000,
      });

      setTourSpots(hybridRes.spots);
      setSourceCounts(hybridRes.sourceCounts);
      setActiveSources(hybridRes.activeSources);
      refreshArchiveStats();
    } catch (e) {
      console.error('하이브리드 데이터 로드 실패:', e);
    } finally {
      setIsRefreshing(false);
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [coords, selectedSourceFilter]);

  // 키워드 검색 핸들러 (5대 하이브리드 엔진 전방위 검색)
  const handleSearchKeyword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!keywordQuery.trim()) {
      setKeywordSearchResults(null);
      return;
    }

    setIsSearchingKeyword(true);
    try {
      const results = await searchHybridTourismSpots(keywordQuery.trim(), coords);
      setKeywordSearchResults(results);
      refreshArchiveStats();
      showToast(`🔍 하이브리드 검색: "${keywordQuery}" 결과 ${results.length}개가 데이터베이스에 축적되었습니다.`);
    } catch (err) {
      console.error('검색 실패:', err);
    } finally {
      setIsSearchingKeyword(false);
    }
  };

  const handleClearSearch = () => {
    setKeywordQuery('');
    setKeywordSearchResults(null);
  };

  // 6. 상황에 따른 필터링된 관광지 목록 도출
  const displaySpotList = keywordSearchResults !== null ? keywordSearchResults : tourSpots;

  const filteredSpots = useMemo(() => {
    let list = [...displaySpotList];

    // 우천 시 또는 상황별 제외 타입 적용 (키워드 검색 모드가 아닐 때만 상황 제외 적용)
    if (keywordSearchResults === null && situation.excludedContentTypeIds.length > 0) {
      list = list.filter(
        (item) => !situation.excludedContentTypeIds.includes(item.contenttypeid)
      );
    }

    // 사용자 수동 카테고리 필터
    if (selectedContentType !== 'ALL') {
      list = list.filter((item) => item.contenttypeid === selectedContentType);
    }

    // 사용자 수동 출처 필터 (검색 결과 시에도 적용)
    if (selectedSourceFilter !== 'ALL') {
      list = list.filter((item) => item.sourceType === selectedSourceFilter);
    }

    // 야간 정렬 (야경/야간 태그 우선)
    if (situation.sortCriteria === 'nightview') {
      list.sort((a, b) => {
        const aNight = a.tagList?.some((t) => t.includes('야경') || t.includes('야간')) ? 1 : 0;
        const bNight = b.tagList?.some((t) => t.includes('야경') || t.includes('야간')) ? 1 : 0;
        return bNight - aNight || a.dist - b.dist;
      });
    } else {
      list.sort((a, b) => a.dist - b.dist);
    }

    return list;
  }, [displaySpotList, situation, selectedContentType, selectedSourceFilter, keywordSearchResults]);

  // 7. 플랜 B 코스 실시간 계산
  const planBCourse: PlanBCourse | null = useMemo(() => {
    return generatePlanBCourse({
      userCoords: coords,
      tourSpots,
      maxRadiusMeter: 5000,
    });
  }, [coords, tourSpots]);

  // 8. 테마 스타일 맵
  const themeStyles: Record<
    WeatherThemeMode,
    {
      bgGradient: string;
      cardBg: string;
      accentBadge: string;
      headerText: string;
      icon: React.ReactNode;
    }
  > = {
    rain: {
      bgGradient: 'from-slate-900 via-sky-950 to-slate-900',
      cardBg: 'bg-slate-800/80 border-slate-700/60',
      accentBadge: 'bg-sky-500/20 text-sky-300 border-sky-400/30',
      headerText: 'text-sky-100',
      icon: <CloudRain className="w-8 h-8 text-sky-400 animate-pulse" />,
    },
    sunny: {
      bgGradient: 'from-blue-600 via-indigo-600 to-sky-700',
      cardBg: 'bg-white border-slate-200 shadow-sm',
      accentBadge: 'bg-amber-500/20 text-amber-300 border-amber-400/30',
      headerText: 'text-white',
      icon: <Sun className="w-8 h-8 text-amber-300 animate-spin-slow" />,
    },
    night: {
      bgGradient: 'from-slate-950 via-purple-950 to-indigo-950',
      cardBg: 'bg-slate-900/90 border-purple-800/40 text-slate-100',
      accentBadge: 'bg-purple-500/20 text-purple-300 border-purple-400/30',
      headerText: 'text-purple-100',
      icon: <Moon className="w-8 h-8 text-purple-300" />,
    },
    heatwave: {
      bgGradient: 'from-amber-600 via-orange-600 to-red-700',
      cardBg: 'bg-white border-slate-200 shadow-sm',
      accentBadge: 'bg-red-500/20 text-red-100 border-red-400/30',
      headerText: 'text-white',
      icon: <Flame className="w-8 h-8 text-red-300 animate-bounce" />,
    },
    snow: {
      bgGradient: 'from-slate-800 via-indigo-950 to-slate-900',
      cardBg: 'bg-slate-800/80 border-slate-700/60',
      accentBadge: 'bg-cyan-500/20 text-cyan-300 border-cyan-400/30',
      headerText: 'text-cyan-100',
      icon: <Snowflake className="w-8 h-8 text-cyan-300 animate-spin" />,
    },
    cloudy: {
      bgGradient: 'from-slate-800 via-slate-900 to-slate-800',
      cardBg: 'bg-slate-800/80 border-slate-700/60',
      accentBadge: 'bg-slate-500/20 text-slate-300 border-slate-400/30',
      headerText: 'text-slate-100',
      icon: <CloudRain className="w-8 h-8 text-slate-300" />,
    },
  };

  const currentTheme = themeStyles[situation.themeMode] || themeStyles.sunny;
  const hasConfiguredKeys = !!(
    getStoredApiKeys().tourApiKey ||
    getStoredApiKeys().kmaApiKey ||
    getStoredApiKeys().kakaoRestApiKey
  );

  const handleToggleFavSpot = (e: React.MouseEvent, spot: TourItem) => {
    e.stopPropagation();
    toggleFavoriteSpot(spot);
    refreshArchiveStats();
  };

  const handleSavePlanB = () => {
    if (planBCourse) {
      savePlanBCourse(planBCourse);
      setIsPlanBSaved(true);
      refreshArchiveStats();
      showToast('🗺️ 플랜 B 코스가 나만의 관광정보 보관함에 저장되었습니다!');
      setTimeout(() => setIsPlanBSaved(false), 3000);
    }
  };

  // 9. 출처별 뱃지 아이콘 및 스타일 헬퍼
  const renderSourceBadge = (spot: TourItem) => {
    switch (spot.sourceType) {
      case 'tourapi':
      case 'api':
        return (
          <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-indigo-950/90 text-indigo-300 border border-indigo-500/30 flex items-center gap-1">
            <Database className="w-3 h-3 text-indigo-400" />
            TourAPI
          </span>
        );
      case 'kakao':
        return (
          <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-amber-950/90 text-amber-300 border border-amber-500/30 flex items-center gap-1">
            <Navigation className="w-3 h-3 text-amber-400" />
            카카오 로컬
          </span>
        );
      case 'culture':
        return (
          <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-purple-950/90 text-purple-300 border border-purple-500/30 flex items-center gap-1">
            <Landmark className="w-3 h-3 text-purple-400" />
            문화데이터
          </span>
        );
      case 'forest':
        return (
          <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-emerald-950/90 text-emerald-300 border border-emerald-500/30 flex items-center gap-1">
            <TreePine className="w-3 h-3 text-emerald-400" />
            산림청·국립공원
          </span>
        );
      default:
        return (
          <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-sky-950/90 text-sky-300 border border-sky-500/30 flex items-center gap-1">
            <Sparkles className="w-3 h-3 text-sky-400" />
            큐레이션
          </span>
        );
    }
  };

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col font-sans selection:bg-sky-500 selection:text-white">
      {/* 1. 최상단 네비게이션 헤더 */}
      <header className="sticky top-0 z-40 bg-slate-950/90 backdrop-blur-md border-b border-slate-800 px-4 sm:px-6 py-3 flex flex-wrap items-center justify-between gap-3 shadow-md">
        {/* 좌측: 로고 & 탭 전환 & 위치 표시 */}
        <div className="flex items-center gap-3 sm:gap-5">
          <div className="flex items-center gap-2">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-sky-500 via-indigo-500 to-amber-400 flex items-center justify-center shadow-lg shadow-sky-500/20">
              <Umbrella className="w-5 h-5 text-slate-950" />
            </div>
            <div>
              <div className="flex items-center gap-1.5">
                <span className="font-black text-lg tracking-tight text-white">날씨로드</span>
                <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-sky-500/10 text-sky-400 border border-sky-500/20">
                  하이브리드 허브
                </span>
              </div>
            </div>
          </div>

          {/* 메인 뷰 모드 탭 (실시간 큐레이션 vs 관광정보 축적 보관함) */}
          <div className="flex items-center bg-slate-900 p-1 rounded-2xl border border-slate-800">
            <button
              onClick={() => setCurrentView('curation')}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold transition flex items-center gap-1.5 ${
                currentView === 'curation'
                  ? 'bg-sky-500 text-slate-950 shadow-md'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              <Compass className="w-3.5 h-3.5" />
              <span>실시간 큐레이션</span>
            </button>
            <button
              onClick={() => setCurrentView('archive')}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold transition flex items-center gap-1.5 ${
                currentView === 'archive'
                  ? 'bg-indigo-600 text-white shadow-md'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              <Database className="w-3.5 h-3.5" />
              <span>관광정보 보관함</span>
              <span
                className={`px-1.5 py-0.2 rounded-full text-[10px] font-bold ${
                  currentView === 'archive'
                    ? 'bg-white text-indigo-900'
                    : 'bg-slate-800 text-indigo-300'
                }`}
              >
                {accumulatedCount}
              </span>
            </button>
          </div>
        </div>

        {/* 우측: 위치 버튼, API 키 설정, 새로고침 */}
        <div className="flex items-center gap-2">
          {/* 현재 위치 변경 버튼 */}
          <button
            id="header-location-btn"
            onClick={() => setIsLocationModalOpen(true)}
            className="flex items-center gap-1.5 text-xs bg-slate-900 hover:bg-slate-800 text-slate-200 px-3 py-2 rounded-xl border border-slate-800 transition max-w-[200px] sm:max-w-xs truncate"
            title="클릭하여 지역 및 좌표 변경"
          >
            <MapPin className="w-3.5 h-3.5 text-sky-400 shrink-0" />
            <span className="font-semibold truncate">{coords.addressName}</span>
            <span className="text-[10px] px-1.5 py-0.5 rounded bg-slate-800 text-slate-400 border border-slate-700 shrink-0">
              변경
            </span>
          </button>

          {/* API 키 설정 버튼 */}
          <button
            id="open-api-key-btn"
            onClick={() => setIsApiKeyModalOpen(true)}
            className={`flex items-center gap-1.5 text-xs px-3 py-2 rounded-xl border transition ${
              hasConfiguredKeys
                ? 'bg-amber-500/10 text-amber-300 border-amber-500/30 hover:bg-amber-500/20'
                : 'bg-slate-900 hover:bg-slate-800 text-slate-200 border-slate-800'
            }`}
          >
            <Key className="w-3.5 h-3.5 text-amber-400" />
            <span className="hidden sm:inline font-medium">5대 API 허브</span>
            {hasConfiguredKeys && (
              <span className="w-2 h-2 rounded-full bg-emerald-400 inline-block animate-pulse" />
            )}
          </button>

          {/* 새로고침 */}
          <button
            id="refresh-btn"
            onClick={() => loadData()}
            disabled={isRefreshing}
            className="flex items-center gap-1.5 text-xs bg-slate-900 hover:bg-slate-800 text-slate-200 px-3 py-2 rounded-xl border border-slate-800 transition"
            title="날씨 및 주변 관광지 새로고침"
          >
            <RefreshCw
              className={`w-3.5 h-3.5 ${isRefreshing ? 'animate-spin text-sky-400' : ''}`}
            />
            <span className="hidden md:inline">갱신</span>
          </button>
        </div>
      </header>

      {/* 모드에 따른 화면 렌더링 */}
      {currentView === 'archive' ? (
        /* 관광정보 축적 보관함 뷰 */
        <TourismArchiveView
          onSelectSpot={(spot) => setSelectedTourItem(spot)}
          onNavigateToMain={() => setCurrentView('curation')}
        />
      ) : (
        /* 실시간 날씨 맞춤 큐레이션 메인 뷰 */
        <>
          {/* 2. 날씨 시뮬레이션 데모 컨트롤러 */}
          <section className="bg-slate-900/90 border-b border-slate-800 px-4 sm:px-6 py-2.5">
            <div className="max-w-6xl mx-auto flex flex-wrap items-center justify-between gap-2.5">
              <div className="flex items-center gap-2 text-xs text-slate-300 font-medium">
                <SlidersHorizontal className="w-3.5 h-3.5 text-sky-400" />
                <span>실시간 상황 시뮬레이터 :</span>
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  id="sim-clear"
                  onClick={() => {
                    setSimulatedPty(0);
                    setSimulatedTemp(23);
                    setSimulatedNight(false);
                  }}
                  className={`px-2.5 py-1 text-xs rounded-md transition font-medium flex items-center gap-1 ${
                    activeWeather.pty === 0 && !activeWeather.isNight && activeWeather.t1h < 32
                      ? 'bg-amber-500 text-slate-950 font-bold shadow'
                      : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                  }`}
                >
                  <Sun className="w-3 h-3" />
                  맑음 (23°C)
                </button>
                <button
                  id="sim-rain"
                  onClick={() => {
                    setSimulatedPty(1);
                    setSimulatedTemp(19);
                    setSimulatedNight(false);
                  }}
                  className={`px-2.5 py-1 text-xs rounded-md transition font-medium flex items-center gap-1 ${
                    [1, 2, 5, 6].includes(activeWeather.pty)
                      ? 'bg-sky-500 text-slate-950 font-bold shadow'
                      : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                  }`}
                >
                  <CloudRain className="w-3 h-3" />
                  우천 (비 내림)
                </button>
                <button
                  id="sim-night"
                  onClick={() => {
                    setSimulatedPty(0);
                    setSimulatedTemp(18);
                    setSimulatedNight(true);
                  }}
                  className={`px-2.5 py-1 text-xs rounded-md transition font-medium flex items-center gap-1 ${
                    activeWeather.isNight
                      ? 'bg-purple-500 text-white font-bold shadow'
                      : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                  }`}
                >
                  <Moon className="w-3 h-3" />
                  일몰 후 야간
                </button>
                <button
                  id="sim-heat"
                  onClick={() => {
                    setSimulatedPty(0);
                    setSimulatedTemp(34);
                    setSimulatedNight(false);
                  }}
                  className={`px-2.5 py-1 text-xs rounded-md transition font-medium flex items-center gap-1 ${
                    activeWeather.t1h >= 32
                      ? 'bg-orange-500 text-white font-bold shadow'
                      : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                  }`}
                >
                  <Flame className="w-3 h-3" />
                  폭염 (34°C)
                </button>
                {(simulatedPty !== null ||
                  simulatedTemp !== null ||
                  simulatedNight !== null) && (
                  <button
                    id="sim-reset"
                    onClick={() => {
                      setSimulatedPty(null);
                      setSimulatedTemp(null);
                      setSimulatedNight(null);
                    }}
                    className="text-[11px] text-slate-400 hover:text-slate-200 underline ml-2"
                  >
                    실황 원복
                  </button>
                )}
              </div>
            </div>
          </section>

          {/* 3. 날씨 반응형 다이내믹 히어로 헤더 */}
          <section
            className={`relative overflow-hidden bg-gradient-to-br ${currentTheme.bgGradient} px-4 sm:px-6 py-8 sm:py-12 transition-all duration-500 shadow-xl`}
          >
            <div className="max-w-6xl mx-auto relative z-10">
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
                {/* 좌측: 기상 브리핑 & 헤더 카피 */}
                <div className="space-y-3 max-w-2xl">
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold border ${currentTheme.accentBadge}`}
                    >
                      <Sparkles className="w-3.5 h-3.5" />
                      {situation.badgeText}
                    </span>
                    <span className="text-xs text-slate-200/80 bg-black/30 px-2.5 py-1 rounded-full backdrop-blur-sm">
                      {activeWeather.isNight ? '야간' : '주간'} · 기온 {activeWeather.t1h}°C · 습도{' '}
                      {activeWeather.reh}% · 풍속 {activeWeather.wsd}m/s
                    </span>
                    <span className="text-xs text-sky-200 bg-sky-950/60 px-2.5 py-1 rounded-full border border-sky-400/30 flex items-center gap-1">
                      <Database className="w-3 h-3" />
                      {accumulatedCount}개 관광정보 축적 중
                    </span>
                  </div>

                  <h1 className="text-2xl sm:text-3xl md:text-4xl font-extrabold text-white tracking-tight leading-tight">
                    {situation.headerTitle}
                  </h1>

                  <p className="text-sm sm:text-base text-slate-200/90 leading-relaxed">
                    {situation.headerSubtitle}
                  </p>

                  <div className="text-xs text-slate-300/80 bg-black/25 p-2.5 rounded-lg border border-white/10 flex items-start gap-2">
                    <Info className="w-4 h-4 text-sky-300 shrink-0 mt-0.5" />
                    <span>{situation.recommendationReason}</span>
                  </div>
                </div>

                {/* 우측: 날씨 아이콘 & '플랜 B 원클릭 버튼' */}
                <div className="flex flex-col sm:flex-row md:flex-col items-start md:items-end gap-3 shrink-0">
                  <div className="flex items-center gap-3 bg-black/40 backdrop-blur-md p-3.5 rounded-2xl border border-white/15">
                    <div className="p-2.5 rounded-xl bg-white/10">{currentTheme.icon}</div>
                    <div>
                      <div className="text-2xl font-black text-white">{activeWeather.t1h}°C</div>
                      <div className="text-xs text-slate-300">
                        {activeWeather.pty > 0
                          ? '강수 감지됨'
                          : activeWeather.isNight
                          ? '일몰 후 밤'
                          : '화창한 맑음'}
                      </div>
                    </div>
                  </div>

                  {/* 플랜 B (실내 대체 코스) 원클릭 트리거 버튼 */}
                  <button
                    id="open-plan-b-btn"
                    onClick={() => setIsPlanBModalOpen(true)}
                    className="w-full sm:w-auto flex items-center justify-center gap-2 px-4 py-3 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-400 hover:to-teal-400 text-white font-bold text-sm shadow-lg shadow-emerald-500/25 transition-transform active:scale-95"
                  >
                    <Umbrella className="w-4 h-4" />
                    <span>원클릭 실내 플랜 B 코스</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </div>
          </section>

          {/* 4. 메인 컨텐츠 영역 */}
          <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 py-8 space-y-6">
            {/* 하이브리드 5대 공공데이터 출처 필터 바 */}
            <div className="p-3 sm:p-4 rounded-2xl bg-slate-900/90 border border-slate-800 flex flex-wrap items-center justify-between gap-3 shadow-sm">
              <div className="flex items-center gap-2 text-xs text-slate-300 font-bold">
                <Layers className="w-4 h-4 text-sky-400" />
                <span>하이브리드 공공데이터 출처 :</span>
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  id="source-filter-all"
                  onClick={() => setSelectedSourceFilter('ALL')}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold transition flex items-center gap-1 ${
                    selectedSourceFilter === 'ALL'
                      ? 'bg-sky-500 text-slate-950 shadow'
                      : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                  }`}
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  전체 통합 ({displaySpotList.length})
                </button>

                <button
                  id="source-filter-tourapi"
                  onClick={() => setSelectedSourceFilter('tourapi')}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold transition flex items-center gap-1 ${
                    selectedSourceFilter === 'tourapi'
                      ? 'bg-indigo-600 text-white shadow'
                      : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                  }`}
                >
                  <Database className="w-3.5 h-3.5 text-indigo-400" />
                  한국관광공사
                </button>

                <button
                  id="source-filter-kakao"
                  onClick={() => setSelectedSourceFilter('kakao')}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold transition flex items-center gap-1 ${
                    selectedSourceFilter === 'kakao'
                      ? 'bg-amber-500 text-slate-950 shadow'
                      : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                  }`}
                >
                  <Navigation className="w-3.5 h-3.5 text-amber-400" />
                  카카오 로컬
                </button>

                <button
                  id="source-filter-culture"
                  onClick={() => setSelectedSourceFilter('culture')}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold transition flex items-center gap-1 ${
                    selectedSourceFilter === 'culture'
                      ? 'bg-purple-600 text-white shadow'
                      : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                  }`}
                >
                  <Landmark className="w-3.5 h-3.5 text-purple-400" />
                  문화데이터광장
                </button>

                <button
                  id="source-filter-forest"
                  onClick={() => setSelectedSourceFilter('forest')}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold transition flex items-center gap-1 ${
                    selectedSourceFilter === 'forest'
                      ? 'bg-emerald-600 text-white shadow'
                      : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                  }`}
                >
                  <TreePine className="w-3.5 h-3.5 text-emerald-400" />
                  산림청·국립공원
                </button>
              </div>
            </div>

            {/* 플랜 B 활성화 배너 */}
            {situation.isPlanBRecommended && planBCourse && (
              <div
                id="plan-b-alert-banner"
                className="p-4 sm:p-5 rounded-2xl bg-gradient-to-r from-emerald-950/80 to-slate-900 border border-emerald-500/40 shadow-lg flex flex-col sm:flex-row sm:items-center justify-between gap-4"
              >
                <div className="space-y-1">
                  <div className="flex items-center gap-2 text-emerald-400 font-bold text-sm">
                    <ShieldCheck className="w-4 h-4" />
                    <span>기상 특보 대응! 실내 안심 플랜 B 코스가 준비되었습니다</span>
                  </div>
                  <p className="text-xs sm:text-sm text-slate-300">
                    문화시설{' '}
                    <strong className="text-white">[{planBCourse.indoorCultureSpot.title}]</strong>{' '}
                    + 실내 카페{' '}
                    <strong className="text-white">[{planBCourse.indoorFoodSpot.title}]</strong>{' '}
                    (총 {planBCourse.totalDistanceKm}km)
                  </p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    onClick={handleSavePlanB}
                    className="px-3.5 py-2 bg-emerald-900/60 hover:bg-emerald-800 text-emerald-200 border border-emerald-600/40 font-bold text-xs rounded-xl transition flex items-center gap-1.5"
                  >
                    <Bookmark className="w-3.5 h-3.5" />
                    {isPlanBSaved ? '보관함 저장됨' : '코스 보관함 저장'}
                  </button>
                  <button
                    id="banner-view-plan-b"
                    onClick={() => setIsPlanBModalOpen(true)}
                    className="px-4 py-2 bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs rounded-xl transition"
                  >
                    코스 상세 및 동선 확인
                  </button>
                </div>
              </div>
            )}

            {/* 실시간 하이브리드 관광지 검색 바 */}
            <form onSubmit={handleSearchKeyword} className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-4 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                placeholder="한국관광공사 · 카카오 · 문화데이터광장 · 산림청 국립공원 통합 실시간 검색..."
                value={keywordQuery}
                onChange={(e) => setKeywordQuery(e.target.value)}
                className="w-full pl-11 pr-24 py-3.5 rounded-2xl bg-slate-900 border border-slate-800 focus:border-sky-500 focus:ring-2 focus:ring-sky-500/20 text-xs sm:text-sm text-white placeholder-slate-500 outline-none shadow-sm transition"
              />
              <div className="absolute right-2.5 top-1/2 -translate-y-1/2 flex items-center gap-1.5">
                {keywordSearchResults !== null && (
                  <button
                    type="button"
                    onClick={handleClearSearch}
                    className="px-2 py-1 text-xs text-slate-400 hover:text-slate-200"
                  >
                    초기화
                  </button>
                )}
                <button
                  type="submit"
                  disabled={isSearchingKeyword}
                  className="px-3.5 py-1.5 bg-sky-500 hover:bg-sky-400 text-slate-950 font-bold text-xs rounded-xl transition disabled:opacity-50"
                >
                  {isSearchingKeyword ? '검색 중...' : '검색'}
                </button>
              </div>
            </form>

            {/* 카테고리 필터링 탭 */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-2 border-b border-slate-800">
              <div>
                <h2 className="text-lg font-bold text-white flex items-center gap-2">
                  <Compass className="w-5 h-5 text-sky-400" />
                  <span>
                    {keywordSearchResults !== null
                      ? `"${keywordQuery}" 하이브리드 검색 결과`
                      : '상황 맞춤 관광지 큐레이션'}
                  </span>
                  <span className="text-xs font-normal text-slate-400">
                    ({filteredSpots.length}곳)
                  </span>
                </h2>
                <p className="text-xs text-slate-400 mt-0.5">
                  한국관광공사 TourAPI · 카카오 로컬 · 문체부 문화데이터 · 산림청 공공데이터 하이브리드
                  집계
                </p>
              </div>

              <div className="flex items-center gap-1.5 overflow-x-auto pb-1 sm:pb-0 scrollbar-none">
                <button
                  id="filter-all"
                  onClick={() => setSelectedContentType('ALL')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition ${
                    selectedContentType === 'ALL'
                      ? 'bg-sky-500 text-slate-950 shadow'
                      : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                  }`}
                >
                  전체 ({displaySpotList.length})
                </button>
                {(['14', '39', '38', '12', '28'] as ContentTypeId[]).map((typeId) => {
                  const isExcluded = situation.excludedContentTypeIds.includes(typeId);
                  const label = CONTENT_TYPE_LABELS[typeId];
                  return (
                    <button
                      key={typeId}
                      id={`filter-${typeId}`}
                      onClick={() => setSelectedContentType(typeId)}
                      disabled={isExcluded && keywordSearchResults === null}
                      className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition flex items-center gap-1 ${
                        selectedContentType === typeId
                          ? 'bg-sky-500 text-slate-950 shadow'
                          : isExcluded && keywordSearchResults === null
                          ? 'bg-slate-900 text-slate-600 cursor-not-allowed border border-slate-800'
                          : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                      }`}
                    >
                      <span>{label.name}</span>
                      {isExcluded && keywordSearchResults === null && (
                        <span className="text-[10px] text-rose-400">(우천제외)</span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* 5. 관광지 카드 그리드 */}
            {loading ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
                {[1, 2, 3, 4, 5, 6].map((i) => (
                  <div
                    key={i}
                    className="h-64 rounded-2xl bg-slate-800/50 animate-pulse border border-slate-800"
                  />
                ))}
              </div>
            ) : filteredSpots.length === 0 ? (
              <div className="text-center py-16 bg-slate-900/50 rounded-2xl border border-slate-800 space-y-3">
                <AlertCircle className="w-10 h-10 text-amber-400 mx-auto" />
                <div className="text-base font-bold text-slate-200">추천 관광지가 없습니다</div>
                <p className="text-xs text-slate-400 max-w-sm mx-auto">
                  {keywordSearchResults !== null
                    ? '검색어와 일치하는 명소가 없습니다. 다른 키워드로 검색해보세요.'
                    : '현재 기상 상태에 적합한 다른 필터를 선택하시거나 지역을 변경해보세요.'}
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
                {filteredSpots.map((item) => {
                  const labelInfo = CONTENT_TYPE_LABELS[item.contenttypeid] || {
                    name: '관광지',
                    tag: '명소',
                    color: 'bg-slate-500/10 text-slate-400',
                  };
                  const isFav = favoriteSpotIds.has(item.contentid);

                  return (
                    <div
                      key={item.contentid}
                      id={`tour-card-${item.contentid}`}
                      onClick={() => setSelectedTourItem(item)}
                      className="group relative rounded-2xl bg-slate-900 border border-slate-800 hover:border-sky-500/50 overflow-hidden transition-all duration-300 hover:shadow-xl hover:shadow-sky-500/5 cursor-pointer flex flex-col"
                    >
                      {/* 카드 썸네일 이미지 */}
                      <div className="relative h-44 w-full overflow-hidden bg-slate-800">
                        <img
                          src={item.firstimage || getFallbackImage(item.contenttypeid, item.contentid)}
                          alt={item.title}
                          className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                          referrerPolicy="no-referrer"
                          onError={(e) => {
                            (e.target as HTMLImageElement).src = getFallbackImage(
                              item.contenttypeid,
                              item.contentid
                            );
                          }}
                        />
                        <div className="absolute inset-0 bg-gradient-to-t from-slate-950 via-slate-950/20 to-transparent" />

                        {/* 카테고리 뱃지 & 실내/실외 구분 */}
                        <div className="absolute top-3 left-3 flex flex-wrap items-center gap-1.5">
                          <span className="px-2.5 py-1 rounded-md text-[11px] font-bold bg-slate-900/90 text-white backdrop-blur-md border border-white/10">
                            {labelInfo.name}
                          </span>
                          {item.isIndoor ? (
                            <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-emerald-500/90 text-slate-950 backdrop-blur-md">
                              실내 안심
                            </span>
                          ) : (
                            <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-amber-500/90 text-slate-950 backdrop-blur-md">
                              야외 명소
                            </span>
                          )}
                        </div>

                        {/* 찜하기 버튼 */}
                        <button
                          onClick={(e) => handleToggleFavSpot(e, item)}
                          className={`absolute top-3 right-3 p-2 rounded-full backdrop-blur-md transition-all ${
                            isFav
                              ? 'bg-rose-500 text-white shadow-md'
                              : 'bg-black/40 hover:bg-black/70 text-white'
                          }`}
                        >
                          <Heart className={`w-3.5 h-3.5 ${isFav ? 'fill-current' : ''}`} />
                        </button>

                        {/* 거리 표시 뱃지 */}
                        <div className="absolute bottom-2.5 right-3 text-xs font-bold text-sky-300 bg-slate-950/80 px-2.5 py-1 rounded-full border border-sky-400/20 flex items-center gap-1">
                          <Navigation className="w-3 h-3 text-sky-400" />
                          <span>
                            {item.dist > 1000
                              ? `${(item.dist / 1000).toFixed(1)}km`
                              : `${item.dist}m`}
                          </span>
                        </div>
                      </div>

                      {/* 카드 텍스트 정보 */}
                      <div className="p-4 flex-1 flex flex-col justify-between space-y-3">
                        <div>
                          <div className="flex items-center justify-between gap-1 mb-1">
                            {renderSourceBadge(item)}
                            {item.trailDifficulty && (
                              <span className="text-[10px] text-emerald-400 font-semibold">
                                난이도: {item.trailDifficulty} ({item.trailLengthKm}km)
                              </span>
                            )}
                          </div>

                          <h3 className="text-base font-bold text-white group-hover:text-sky-300 transition line-clamp-1">
                            {item.title}
                          </h3>
                          <p className="text-xs text-slate-400 mt-1 flex items-start gap-1 line-clamp-1">
                            <MapPin className="w-3.5 h-3.5 text-slate-500 shrink-0 mt-0.5" />
                            <span>{item.addr1}</span>
                          </p>
                        </div>

                        {/* 태그 리스트 */}
                        {item.tagList && item.tagList.length > 0 && (
                          <div className="flex flex-wrap gap-1">
                            {item.tagList.map((tag, idx) => (
                              <span
                                key={idx}
                                className="text-[10px] px-2 py-0.5 rounded bg-slate-800 text-slate-300 border border-slate-700"
                              >
                                #{tag}
                              </span>
                            ))}
                          </div>
                        )}

                        <div className="pt-2 border-t border-slate-800/80 flex items-center justify-between text-xs text-slate-400">
                          <span className="text-[11px] text-slate-500 flex items-center gap-1">
                            {item.sourceProviderName || '하이브리드 공공데이터'}
                          </span>
                          <span className="text-sky-400 font-semibold flex items-center gap-0.5 group-hover:translate-x-0.5 transition">
                            상세 정보 & 메모 <ChevronRight className="w-3.5 h-3.5" />
                          </span>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </main>
        </>
      )}

      {/* 6. 플랜 B (실내 대체 코스) 모달 다이얼로그 */}
      {isPlanBModalOpen && planBCourse && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-fade-in">
          <div
            id="plan-b-modal"
            className="bg-slate-900 border border-emerald-500/40 rounded-3xl max-w-2xl w-full max-h-[90vh] overflow-y-auto p-6 space-y-6 shadow-2xl"
          >
            <div className="flex items-start justify-between">
              <div className="space-y-1">
                <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
                  <Umbrella className="w-3.5 h-3.5" />
                  실내 안심 플랜 B 코스
                </div>
                <h3 className="text-xl font-black text-white">{planBCourse.title}</h3>
                <p className="text-xs text-slate-300">{planBCourse.description}</p>
              </div>
              <button
                id="close-plan-b-modal"
                onClick={() => setIsPlanBModalOpen(false)}
                className="w-8 h-8 rounded-full bg-slate-800 hover:bg-slate-700 text-slate-300 flex items-center justify-center"
              >
                ✕
              </button>
            </div>

            {/* 코스 타임라인 (1곳: 실내 문화시설 + 2곳: 실내 카페/맛집) */}
            <div className="space-y-4 relative before:absolute before:left-4 before:top-6 before:bottom-6 before:w-0.5 before:bg-emerald-500/30">
              {/* 스텝 1: 실내 문화시설 */}
              <div className="relative pl-10 space-y-2">
                <div className="absolute left-2 top-1 -translate-x-1/2 w-5 h-5 rounded-full bg-emerald-500 flex items-center justify-center text-slate-950 font-black text-[10px]">
                  1
                </div>
                <div
                  onClick={() => setSelectedTourItem(planBCourse.indoorCultureSpot)}
                  className="p-3.5 rounded-xl bg-slate-800/80 hover:bg-slate-800 cursor-pointer border border-slate-700 space-y-2 transition"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-bold text-emerald-400 bg-emerald-500/10 px-2 py-0.5 rounded">
                      [1단계] 실내 문화시설 관람
                    </span>
                    <span className="text-xs text-slate-400">
                      내 위치에서 {planBCourse.indoorCultureSpot.dist}m
                    </span>
                  </div>
                  <div className="flex gap-3">
                    <img
                      src={planBCourse.indoorCultureSpot.firstimage}
                      alt={planBCourse.indoorCultureSpot.title}
                      className="w-20 h-16 rounded-lg object-cover"
                      referrerPolicy="no-referrer"
                    />
                    <div className="space-y-0.5">
                      <div className="text-sm font-bold text-white">
                        {planBCourse.indoorCultureSpot.title}
                      </div>
                      <div className="text-xs text-slate-400">
                        {planBCourse.indoorCultureSpot.addr1}
                      </div>
                      {planBCourse.indoorCultureSpot.tel && (
                        <div className="text-xs text-slate-500 flex items-center gap-1">
                          <Phone className="w-3 h-3" />
                          {planBCourse.indoorCultureSpot.tel}
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              </div>

              {/* 이동 간격 */}
              <div className="relative pl-10">
                <div className="text-xs text-emerald-400/80 bg-emerald-950/40 px-3 py-1 rounded-md inline-flex items-center gap-1.5 border border-emerald-500/20">
                  <ArrowRight className="w-3 h-3" />
                  <span>실내 지하연결 / 도보 이동 (쾌적 동선)</span>
                </div>
              </div>

              {/* 스텝 2: 실내 카페/맛집 */}
              <div className="relative pl-10 space-y-2">
                <div className="absolute left-2 top-1 -translate-x-1/2 w-5 h-5 rounded-full bg-emerald-500 flex items-center justify-center text-slate-950 font-black text-[10px]">
                  2
                </div>
                <div
                  onClick={() => setSelectedTourItem(planBCourse.indoorFoodSpot)}
                  className="p-3.5 rounded-xl bg-slate-800/80 hover:bg-slate-800 cursor-pointer border border-slate-700 space-y-2 transition"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-bold text-teal-400 bg-teal-500/10 px-2 py-0.5 rounded">
                      [2단계] 아늑한 감성 카페 & 디저트
                    </span>
                    <span className="text-xs text-slate-400">
                      내 위치에서 {planBCourse.indoorFoodSpot.dist}m
                    </span>
                  </div>
                  <div className="flex gap-3">
                    <img
                      src={planBCourse.indoorFoodSpot.firstimage}
                      alt={planBCourse.indoorFoodSpot.title}
                      className="w-20 h-16 rounded-lg object-cover"
                      referrerPolicy="no-referrer"
                    />
                    <div className="space-y-0.5">
                      <div className="text-sm font-bold text-white">
                        {planBCourse.indoorFoodSpot.title}
                      </div>
                      <div className="text-xs text-slate-400">
                        {planBCourse.indoorFoodSpot.addr1}
                      </div>
                      {planBCourse.indoorFoodSpot.tel && (
                        <div className="text-xs text-slate-500 flex items-center gap-1">
                          <Phone className="w-3 h-3" />
                          {planBCourse.indoorFoodSpot.tel}
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* 동선 요약 & 우천 팁 */}
            <div className="bg-slate-950 p-4 rounded-2xl border border-slate-800 space-y-2">
              <div className="text-xs font-bold text-slate-200 flex items-center gap-1.5">
                <Clock className="w-3.5 h-3.5 text-emerald-400" />
                <span>
                  추천 소요 시간: 약 {planBCourse.estimatedDurationHours}시간 | 총 이동 거리:{' '}
                  {planBCourse.totalDistanceKm}km
                </span>
              </div>
              <ul className="text-xs text-slate-400 space-y-1 pl-4 list-disc">
                {planBCourse.tips.map((tip, idx) => (
                  <li key={idx}>{tip}</li>
                ))}
              </ul>
            </div>

            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={handleSavePlanB}
                className="flex-1 py-3 bg-slate-800 hover:bg-slate-700 text-white font-bold text-sm rounded-xl border border-slate-700 transition flex items-center justify-center gap-2"
              >
                <Bookmark className="w-4 h-4 text-amber-400" />
                {isPlanBSaved ? '보관함에 저장 완료!' : '나만의 코스로 저장하기'}
              </button>
              <button
                id="confirm-plan-b"
                onClick={() => setIsPlanBModalOpen(false)}
                className="flex-1 py-3 bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-sm rounded-xl transition"
              >
                이 코스로 여행 시작하기
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 7. 고품질 관광지 상세 & 여행 메모 모달 */}
      <TourDetailModal
        spot={selectedTourItem}
        isOpen={!!selectedTourItem}
        onClose={() => setSelectedTourItem(null)}
        currentWeather={activeWeather}
        onFavoriteChanged={refreshArchiveStats}
      />

      {/* 8. 5대 하이브리드 API 키 연동 허브 모달 */}
      <ApiKeyModal
        isOpen={isApiKeyModalOpen}
        onClose={() => setIsApiKeyModalOpen(false)}
        onKeysUpdated={() => {
          loadData();
          refreshArchiveStats();
        }}
        currentCoords={coords}
      />

      {/* 9. 위치/지역 선택 모달 */}
      <LocationSelectModal
        isOpen={isLocationModalOpen}
        onClose={() => setIsLocationModalOpen(false)}
        currentCoords={coords}
        locationStatus={locationStatus}
        onSelectLocation={(newCoords, status = 'preset') => {
          setCoords(newCoords);
          setLocationStatus(status);
          loadData(newCoords);
          showToast(`📍 "${newCoords.addressName}"(으)로 위치가 변경되었습니다.`);
        }}
        onResetGps={acquireGpsLocation}
      />

      {/* 안내 토스트 */}
      {toastMessage && (
        <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-50 animate-in slide-in-from-bottom-5 duration-200">
          <div className="flex items-center gap-2.5 px-5 py-3 rounded-2xl bg-slate-900/95 text-white border border-slate-700 shadow-2xl backdrop-blur-md text-xs font-semibold">
            <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse shrink-0" />
            <span className="truncate max-w-xs sm:max-w-md">{toastMessage}</span>
            <button
              onClick={() => setToastMessage(null)}
              className="ml-2 text-slate-400 hover:text-white"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* 10. 푸터 */}
      <footer className="mt-auto border-t border-slate-900 bg-slate-950 px-4 py-6 text-center text-xs text-slate-500">
        <p>
          한국관광공사 TourAPI 4.0 · 카카오 로컬 · 문화데이터광장 · 산림청/국립공원 · 기상청 초단기실황
          하이브리드 연동
        </p>
        <p className="mt-1 text-[11px] text-slate-600">
          날씨로드 (Weather Road) © 2026. All rights reserved.
        </p>
      </footer>
    </div>
  );
}
