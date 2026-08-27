import React, { useState, useEffect, useRef } from 'react';
import {
  Database,
  Heart,
  Umbrella,
  Moon,
  CloudSun,
  Coffee,
  Bookmark,
  MapPin,
  Star,
  Search,
  Download,
  Upload,
  Sparkles,
  Trash2,
  ExternalLink,
  ChevronRight,
  RefreshCw,
  FolderHeart,
  CheckCircle2,
  FileJson,
  Layers,
} from 'lucide-react';
import { TourItem, PlanBCourse, UserArchiveSpot } from '../types/weatherTour';
import {
  getAccumulatedSpots,
  getFavoriteSpotIds,
  getUserNotes,
  getSavedCourses,
  toggleFavoriteSpot,
  exportArchiveDataJSON,
  importArchiveDataJSON,
  autoAccumulateSpots,
} from '../services/tourismArchiveService';
import { POPULAR_LOCATIONS } from '../data/popularLocations';

interface TourismArchiveViewProps {
  onSelectSpot: (spot: TourItem) => void;
  onNavigateToMain: () => void;
}

type ArchiveFilterType =
  | 'all'
  | 'favorite'
  | 'rain_indoor'
  | 'night_view'
  | 'sunny_outdoor'
  | 'gourmet_cafe'
  | 'courses'
  | 'notes';

export default function TourismArchiveView({
  onSelectSpot,
  onNavigateToMain,
}: TourismArchiveViewProps) {
  const [activeFilter, setActiveFilter] = useState<ArchiveFilterType>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [accumulatedSpots, setAccumulatedSpots] = useState<UserArchiveSpot[]>([]);
  const [savedCourses, setSavedCourses] = useState<PlanBCourse[]>([]);
  const [favoriteIds, setFavoriteIds] = useState<Set<string>>(new Set());
  const [userNotes, setUserNotes] = useState<Record<string, { rating: number; note: string; updatedAt: string }>>({});
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);

  const refreshData = () => {
    const spots = getAccumulatedSpots();
    const courses = getSavedCourses();
    const favs = getFavoriteSpotIds();
    const notes = getUserNotes();

    setAccumulatedSpots(spots);
    setSavedCourses(courses);
    setFavoriteIds(favs);
    setUserNotes(notes);
  };

  useEffect(() => {
    refreshData();
  }, []);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3500);
  };

  // 1. 전국 주요 명소 100+ 원클릭 일괄 축적
  const handleBulkAccumulateAllPresets = () => {
    const allSpots: TourItem[] = [];
    POPULAR_LOCATIONS.forEach((loc) => {
      loc.curatedSpots.forEach((spot) => {
        allSpots.push({
          contentid: spot.contentid,
          contenttypeid: spot.contenttypeid,
          title: spot.title,
          addr1: spot.addr1,
          firstimage: spot.image,
          mapx: loc.longitude + spot.lngOffset,
          mapy: loc.latitude + spot.latOffset,
          dist: 1000,
          tel: spot.tel,
          isIndoor: spot.isIndoor,
          sourceType: 'curated',
          overview: `${spot.title}은(는) ${loc.name} 지역의 대표적인 ${spot.isIndoor ? '실내 문화' : '야외 관광'} 명소입니다.`,
          useTime: '10:00 ~ 19:00',
          restDate: '연중무휴',
          parking: '주차 가능',
          tagList: spot.tagList,
        });
      });
    });

    const count = autoAccumulateSpots(allSpots, '전국 17개 시도 대표 명소 일괄 축적');
    refreshData();
    showToast(`✨ 전국 17개 시도 ${allSpots.length}개의 엄선 관광지가 데이터베이스에 성공적으로 축적되었습니다!`);
  };

  // 2. JSON 백업 다운로드
  const handleExportJSON = () => {
    const json = exportArchiveDataJSON();
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `날씨길_관광정보_축적데이터_${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    showToast('📥 축적된 관광 데이터가 JSON 파일로 안전하게 백업되었습니다.');
  };

  // 3. JSON 백업 불러오기
  const handleImportJSON = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      const content = event.target?.result as string;
      if (content) {
        const result = importArchiveDataJSON(content);
        if (result.success) {
          refreshData();
          showToast(`📤 ${result.message}`);
        } else {
          showToast(`❌ ${result.message}`);
        }
      }
    };
    reader.readAsText(file);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  // 4. 찜 토글
  const handleToggleFavorite = (e: React.MouseEvent, spot: TourItem) => {
    e.stopPropagation();
    toggleFavoriteSpot(spot);
    refreshData();
  };

  // 5. 아카이브 필터링 로직
  const filteredSpots = accumulatedSpots.filter((spot) => {
    // 검색어 필터
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      const matchTitle = spot.title.toLowerCase().includes(q);
      const matchAddr = spot.addr1.toLowerCase().includes(q);
      const matchTag = spot.tagList?.some((t) => t.toLowerCase().includes(q));
      const matchNote = userNotes[spot.contentid]?.note.toLowerCase().includes(q);
      if (!matchTitle && !matchAddr && !matchTag && !matchNote) return false;
    }

    // 카테고리 필터
    if (activeFilter === 'favorite') {
      return favoriteIds.has(spot.contentid);
    }
    if (activeFilter === 'rain_indoor') {
      return spot.isIndoor || spot.contenttypeid === '14' || spot.collectionTag === 'rain_indoor';
    }
    if (activeFilter === 'night_view') {
      return spot.tagList?.some((t) => t.includes('야경') || t.includes('달빛') || t.includes('밤')) || spot.collectionTag === 'night_view';
    }
    if (activeFilter === 'sunny_outdoor') {
      return !spot.isIndoor && ['12', '28'].includes(spot.contenttypeid);
    }
    if (activeFilter === 'gourmet_cafe') {
      return spot.contenttypeid === '39' || spot.tagList?.some((t) => t.includes('카페') || t.includes('맛집'));
    }
    if (activeFilter === 'notes') {
      return !!userNotes[spot.contentid]?.note;
    }

    return true;
  });

  return (
    <div className="w-full max-w-7xl mx-auto px-4 sm:px-6 py-6 sm:py-8 space-y-8 animate-in fade-in duration-300">
      {/* 1. 상단 타이틀 & 통계 카드 배너 */}
      <div className="rounded-3xl bg-gradient-to-br from-slate-900 via-indigo-950 to-slate-900 text-white p-6 sm:p-8 shadow-2xl border border-indigo-900/40 relative overflow-hidden">
        <div className="absolute top-0 right-0 -mt-8 -mr-8 w-64 h-64 bg-indigo-500/10 rounded-full blur-3xl pointer-events-none" />

        <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="space-y-2">
            <div className="flex items-center gap-2">
              <span className="px-3 py-1 rounded-full text-xs font-bold bg-indigo-500/20 text-indigo-300 border border-indigo-500/30 flex items-center gap-1.5">
                <Database className="w-3.5 h-3.5" />
                관광정보 축적 아카이브 & 여행 수첩
              </span>
              <span className="text-xs text-slate-400">데이터 영구 보존 & 오프라인 지원</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-black tracking-tight text-white">
              나만의 관광정보 보관함
            </h1>
            <p className="text-xs sm:text-sm text-slate-300 max-w-2xl leading-relaxed">
              조회한 관광지와 공공데이터 명소가 날씨별·테마별로 안전하게 자동 축적됩니다. 나만의 여행 메모와 별점을 남기고 언제든 파일로 백업할 수 있습니다.
            </p>
          </div>

          {/* 액션 버튼 그룹 */}
          <div className="flex flex-wrap items-center gap-2.5">
            <button
              onClick={handleBulkAccumulateAllPresets}
              className="px-3.5 py-2.5 rounded-2xl text-xs font-bold bg-indigo-600 hover:bg-indigo-500 text-white shadow-lg shadow-indigo-600/30 transition flex items-center gap-1.5"
            >
              <Sparkles className="w-4 h-4 text-amber-300" />
              전국 100대 명소 일괄 축적
            </button>
            <button
              onClick={handleExportJSON}
              className="px-3.5 py-2.5 rounded-2xl text-xs font-bold bg-slate-800/90 hover:bg-slate-700 text-slate-200 border border-slate-700 transition flex items-center gap-1.5"
            >
              <Download className="w-4 h-4 text-sky-400" />
              데이터 내보내기 (JSON)
            </button>
            <label className="px-3.5 py-2.5 rounded-2xl text-xs font-bold bg-slate-800/90 hover:bg-slate-700 text-slate-200 border border-slate-700 transition flex items-center gap-1.5 cursor-pointer">
              <Upload className="w-4 h-4 text-emerald-400" />
              데이터 불러오기
              <input
                ref={fileInputRef}
                type="file"
                accept=".json"
                onChange={handleImportJSON}
                className="hidden"
              />
            </label>
          </div>
        </div>

        {/* 통계 요약 그리드 */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 sm:gap-4 mt-6 pt-6 border-t border-indigo-900/50">
          <div className="p-3.5 rounded-2xl bg-white/5 border border-white/10 backdrop-blur-sm">
            <span className="text-xs text-slate-400 block mb-1">총 축적된 명소</span>
            <span className="text-xl sm:text-2xl font-black text-indigo-300">
              {accumulatedSpots.length} <span className="text-xs font-normal text-slate-400">곳</span>
            </span>
          </div>
          <div className="p-3.5 rounded-2xl bg-white/5 border border-white/10 backdrop-blur-sm">
            <span className="text-xs text-slate-400 block mb-1">💖 찜한 즐겨찾기</span>
            <span className="text-xl sm:text-2xl font-black text-rose-400">
              {favoriteIds.size} <span className="text-xs font-normal text-slate-400">곳</span>
            </span>
          </div>
          <div className="p-3.5 rounded-2xl bg-white/5 border border-white/10 backdrop-blur-sm">
            <span className="text-xs text-slate-400 block mb-1">📝 작성한 여행 메모</span>
            <span className="text-xl sm:text-2xl font-black text-amber-300">
              {Object.keys(userNotes).length} <span className="text-xs font-normal text-slate-400">개</span>
            </span>
          </div>
          <div className="p-3.5 rounded-2xl bg-white/5 border border-white/10 backdrop-blur-sm">
            <span className="text-xs text-slate-400 block mb-1">🗺️ 저장된 플랜B 코스</span>
            <span className="text-xl sm:text-2xl font-black text-emerald-400">
              {savedCourses.length} <span className="text-xs font-normal text-slate-400">개</span>
            </span>
          </div>
        </div>
      </div>

      {/* 2. 검색창 및 테마별 컬렉션 필터 바 */}
      <div className="space-y-4">
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
          {/* 내부 검색 인풋 */}
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-4 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="축적된 관광지 이름, 주소, 태그, 여행 메모 검색..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-11 pr-4 py-3 rounded-2xl border border-slate-200 bg-white focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100 outline-none text-xs sm:text-sm text-slate-800 shadow-sm transition"
            />
            {searchQuery && (
              <button
                onClick={() => setSearchQuery('')}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-slate-400 hover:text-slate-600 px-2 py-1"
              >
                지우기
              </button>
            )}
          </div>

          {/* 메인 큐레이션으로 돌아가기 버튼 */}
          <button
            onClick={onNavigateToMain}
            className="px-4 py-3 rounded-2xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold shadow-md transition flex items-center justify-center gap-1.5 shrink-0"
          >
            <span>실시간 날씨 큐레이션으로 복귀</span>
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>

        {/* 컬렉션 탭 필터 */}
        <div className="flex items-center gap-2 overflow-x-auto pb-2 scrollbar-none">
          <button
            onClick={() => setActiveFilter('all')}
            className={`px-4 py-2 rounded-2xl text-xs font-bold whitespace-nowrap transition-all flex items-center gap-1.5 ${
              activeFilter === 'all'
                ? 'bg-indigo-600 text-white shadow-md shadow-indigo-600/30'
                : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-50'
            }`}
          >
            <Layers className="w-3.5 h-3.5" />
            전체 축적 명소 ({accumulatedSpots.length})
          </button>
          <button
            onClick={() => setActiveFilter('favorite')}
            className={`px-4 py-2 rounded-2xl text-xs font-bold whitespace-nowrap transition-all flex items-center gap-1.5 ${
              activeFilter === 'favorite'
                ? 'bg-rose-500 text-white shadow-md shadow-rose-500/30'
                : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-50'
            }`}
          >
            <Heart className="w-3.5 h-3.5 fill-current" />
            💖 찜한 장소 ({favoriteIds.size})
          </button>
          <button
            onClick={() => setActiveFilter('rain_indoor')}
            className={`px-4 py-2 rounded-2xl text-xs font-bold whitespace-nowrap transition-all flex items-center gap-1.5 ${
              activeFilter === 'rain_indoor'
                ? 'bg-emerald-600 text-white shadow-md'
                : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-50'
            }`}
          >
            <Umbrella className="w-3.5 h-3.5" />
            ☔ 비/눈 올 때 실내 안식처
          </button>
          <button
            onClick={() => setActiveFilter('night_view')}
            className={`px-4 py-2 rounded-2xl text-xs font-bold whitespace-nowrap transition-all flex items-center gap-1.5 ${
              activeFilter === 'night_view'
                ? 'bg-indigo-900 text-white shadow-md'
                : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-50'
            }`}
          >
            <Moon className="w-3.5 h-3.5" />
            🌙 야경 & 달빛 코스
          </button>
          <button
            onClick={() => setActiveFilter('sunny_outdoor')}
            className={`px-4 py-2 rounded-2xl text-xs font-bold whitespace-nowrap transition-all flex items-center gap-1.5 ${
              activeFilter === 'sunny_outdoor'
                ? 'bg-amber-500 text-white shadow-md'
                : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-50'
            }`}
          >
            <CloudSun className="w-3.5 h-3.5" />
            ☀️ 맑은 날 야외 명소
          </button>
          <button
            onClick={() => setActiveFilter('gourmet_cafe')}
            className={`px-4 py-2 rounded-2xl text-xs font-bold whitespace-nowrap transition-all flex items-center gap-1.5 ${
              activeFilter === 'gourmet_cafe'
                ? 'bg-amber-700 text-white shadow-md'
                : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-50'
            }`}
          >
            <Coffee className="w-3.5 h-3.5" />
            ☕ 미식 & 감성 카페
          </button>
          <button
            onClick={() => setActiveFilter('notes')}
            className={`px-4 py-2 rounded-2xl text-xs font-bold whitespace-nowrap transition-all flex items-center gap-1.5 ${
              activeFilter === 'notes'
                ? 'bg-purple-600 text-white shadow-md'
                : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-50'
            }`}
          >
            <Bookmark className="w-3.5 h-3.5" />
            📝 나의 여행 메모 ({Object.keys(userNotes).length})
          </button>
          <button
            onClick={() => setActiveFilter('courses')}
            className={`px-4 py-2 rounded-2xl text-xs font-bold whitespace-nowrap transition-all flex items-center gap-1.5 ${
              activeFilter === 'courses'
                ? 'bg-sky-600 text-white shadow-md'
                : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-50'
            }`}
          >
            <FolderHeart className="w-3.5 h-3.5" />
            🗺️ 저장된 코스 ({savedCourses.length})
          </button>
        </div>
      </div>

      {/* 3. 코스 목록 뷰 (activeFilter === 'courses') */}
      {activeFilter === 'courses' ? (
        <div className="space-y-4">
          {savedCourses.length === 0 ? (
            <div className="p-12 text-center bg-white rounded-3xl border border-slate-200/80 space-y-3">
              <FolderHeart className="w-10 h-10 text-slate-300 mx-auto" />
              <h3 className="font-bold text-slate-700 text-base">저장된 플랜 B 추천 코스가 없습니다</h3>
              <p className="text-xs text-slate-500 max-w-sm mx-auto">
                메인 화면에서 날씨 상황별로 추천되는 실내 문화+미식 2스텝 코스를 저장해보세요!
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {savedCourses.map((course) => (
                <div
                  key={course.id}
                  className="p-5 rounded-3xl bg-white border border-slate-200 shadow-sm hover:shadow-md transition space-y-4"
                >
                  <div className="flex items-center justify-between">
                    <span className="px-3 py-1 rounded-full text-xs font-bold bg-indigo-50 text-indigo-700">
                      플랜 B 코스 (약 {course.estimatedDurationHours}시간 소요)
                    </span>
                    <span className="text-xs text-slate-400 font-medium">총 {course.totalDistanceKm}km</span>
                  </div>
                  <div>
                    <h3 className="font-black text-slate-800 text-lg">{course.title}</h3>
                    <p className="text-xs text-slate-600 mt-1">{course.description}</p>
                  </div>
                  <div className="grid grid-cols-2 gap-2 pt-2 border-t border-slate-100 text-xs">
                    <div
                      onClick={() => onSelectSpot(course.indoorCultureSpot)}
                      className="p-3 rounded-2xl bg-slate-50 hover:bg-slate-100 cursor-pointer transition space-y-1"
                    >
                      <span className="text-[10px] font-bold text-indigo-600 block">STEP 1 실내 문화</span>
                      <p className="font-bold text-slate-800 truncate">{course.indoorCultureSpot.title}</p>
                    </div>
                    <div
                      onClick={() => onSelectSpot(course.indoorFoodSpot)}
                      className="p-3 rounded-2xl bg-slate-50 hover:bg-slate-100 cursor-pointer transition space-y-1"
                    >
                      <span className="text-[10px] font-bold text-amber-600 block">STEP 2 실내 미식</span>
                      <p className="font-bold text-slate-800 truncate">{course.indoorFoodSpot.title}</p>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      ) : (
        /* 4. 관광지 카드 그리드 뷰 */
        <div>
          {filteredSpots.length === 0 ? (
            <div className="p-12 text-center bg-white rounded-3xl border border-slate-200/80 space-y-4">
              <Database className="w-12 h-12 text-slate-300 mx-auto" />
              <div className="space-y-1">
                <h3 className="font-bold text-slate-800 text-base">축적된 관광지 정보가 없습니다</h3>
                <p className="text-xs text-slate-500 max-w-sm mx-auto">
                  {searchQuery
                    ? `"${searchQuery}"에 일치하는 장소가 없습니다.`
                    : '메인 화면에서 위치를 탐색하거나, 상단의 [전국 100대 명소 일괄 축적] 버튼을 눌러보세요!'}
                </p>
              </div>
              <button
                onClick={handleBulkAccumulateAllPresets}
                className="px-5 py-2.5 rounded-2xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold shadow-md transition inline-flex items-center gap-1.5"
              >
                <Sparkles className="w-4 h-4" />
                전국 100대 명소 지금 바로 축적하기
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4 sm:gap-5">
              {filteredSpots.map((spot) => {
                const isFav = favoriteIds.has(spot.contentid);
                const noteInfo = userNotes[spot.contentid];

                return (
                  <div
                    key={spot.contentid}
                    onClick={() => onSelectSpot(spot)}
                    className="group relative bg-white rounded-3xl border border-slate-200/90 shadow-sm hover:shadow-xl hover:-translate-y-1 transition duration-300 overflow-hidden flex flex-col cursor-pointer"
                  >
                    {/* 상단 이미지 */}
                    <div className="relative h-44 w-full bg-slate-900 overflow-hidden shrink-0">
                      <img
                        src={spot.firstimage}
                        alt={spot.title}
                        className="w-full h-full object-cover group-hover:scale-105 transition duration-500"
                        referrerPolicy="no-referrer"
                      />
                      <div className="absolute inset-0 bg-gradient-to-t from-slate-950/80 via-transparent to-black/20" />

                      {/* 찜하기 버튼 */}
                      <button
                        onClick={(e) => handleToggleFavorite(e, spot)}
                        title={isFav ? '찜 취소' : '찜하기'}
                        className={`absolute top-3 right-3 p-2 rounded-full backdrop-blur-md transition-all ${
                          isFav
                            ? 'bg-rose-500 text-white shadow-md'
                            : 'bg-black/40 hover:bg-black/70 text-white'
                        }`}
                      >
                        <Heart className={`w-3.5 h-3.5 ${isFav ? 'fill-current' : ''}`} />
                      </button>

                      {/* 태그 배지 */}
                      <div className="absolute top-3 left-3 flex items-center gap-1.5">
                        {spot.isIndoor ? (
                          <span className="px-2.5 py-1 rounded-full text-[11px] font-bold bg-emerald-500 text-white shadow-sm flex items-center gap-1">
                            <Umbrella className="w-3 h-3" />
                            실내 안식처
                          </span>
                        ) : (
                          <span className="px-2.5 py-1 rounded-full text-[11px] font-bold bg-amber-500 text-white shadow-sm flex items-center gap-1">
                            <CloudSun className="w-3 h-3" />
                            야외 명소
                          </span>
                        )}
                      </div>

                      {/* 하단 타이틀 & 카테고리 */}
                      <div className="absolute bottom-3 left-3 right-3 text-white">
                        <span className="text-[10px] text-slate-300 block mb-0.5">
                          {spot.tagList?.[0] || '관광명소'}
                        </span>
                        <h4 className="font-bold text-sm text-white truncate group-hover:text-amber-300 transition">
                          {spot.title}
                        </h4>
                      </div>
                    </div>

                    {/* 본문 정보 */}
                    <div className="p-4 flex-1 flex flex-col justify-between space-y-3">
                      <p className="text-xs text-slate-500 flex items-start gap-1 line-clamp-1">
                        <MapPin className="w-3.5 h-3.5 text-rose-500 shrink-0 mt-0.5" />
                        <span>{spot.addr1}</span>
                      </p>

                      {/* 사용자 메모 프리뷰 (있을 경우) */}
                      {noteInfo?.note && (
                        <div className="p-2.5 rounded-xl bg-indigo-50/80 border border-indigo-100 text-[11px] text-indigo-900 space-y-1">
                          <div className="flex items-center justify-between font-semibold">
                            <span className="flex items-center gap-1">
                              <Bookmark className="w-3 h-3 text-indigo-600" />
                              나의 여행 메모
                            </span>
                            <div className="flex items-center text-amber-500">
                              <Star className="w-3 h-3 fill-current" />
                              <span className="ml-0.5 font-bold">{noteInfo.rating}</span>
                            </div>
                          </div>
                          <p className="line-clamp-2 text-indigo-800">{noteInfo.note}</p>
                        </div>
                      )}

                      {/* 하단 축적 시점 및 상세 버튼 */}
                      <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-[11px]">
                        <span className="text-slate-400">
                          {spot.savedWeatherCondition || '데이터베이스 축적 완료'}
                        </span>
                        <span className="font-bold text-indigo-600 flex items-center gap-0.5 group-hover:translate-x-0.5 transition">
                          상세보기 <ChevronRight className="w-3 h-3" />
                        </span>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* 안내 토스트 */}
      {toastMessage && (
        <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-50 animate-in slide-in-from-bottom-5 duration-200">
          <div className="flex items-center gap-2.5 px-5 py-3 rounded-2xl bg-slate-900 text-white border border-slate-700 shadow-2xl backdrop-blur-md text-xs font-semibold">
            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
            <span>{toastMessage}</span>
          </div>
        </div>
      )}
    </div>
  );
}
