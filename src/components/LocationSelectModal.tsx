import React, { useState, useRef } from 'react';
import {
  MapPin,
  Navigation,
  Search,
  Check,
  X,
  Compass,
  Globe,
  Map as MapIcon,
  Sparkles,
  ArrowRight,
  ChevronRight,
  Sliders,
  RotateCcw
} from 'lucide-react';
import { POPULAR_LOCATIONS, searchLocationsByKeyword, LocationPreset } from '../data/popularLocations';
import { Coordinates } from '../types/weatherTour';

interface LocationSelectModalProps {
  isOpen: boolean;
  onClose: () => void;
  currentCoords: Coordinates;
  onSelectLocation: (newCoords: Coordinates, status?: 'gps' | 'preset' | 'custom') => void;
  onResetGps: () => void;
  locationStatus: 'gps' | 'preset' | 'custom' | 'fallback';
}

// 대한민국 주요 행정구역 및 기준 좌표 맵
const KOREA_REGION_POINTS = [
  { name: '서울특별시', lat: 37.5665, lng: 126.9780, category: '수도권' },
  { name: '인천광역시', lat: 37.4563, lng: 126.7052, category: '수도권' },
  { name: '경기도 수원시', lat: 37.2636, lng: 127.0286, category: '수도권' },
  { name: '경기도 성남(판교)', lat: 37.3947, lng: 127.1112, category: '수도권' },
  { name: '경기도 가평군', lat: 37.8315, lng: 127.5097, category: '수도권' },
  { name: '강원도 춘천시', lat: 37.8813, lng: 127.7298, category: '강원/동해' },
  { name: '강원도 강릉시', lat: 37.7519, lng: 128.8761, category: '강원/동해' },
  { name: '강원도 속초시', lat: 38.2070, lng: 128.5918, category: '강원/동해' },
  { name: '강원도 평창군', lat: 37.3705, lng: 128.3902, category: '강원/동해' },
  { name: '대전광역시', lat: 36.3504, lng: 127.3845, category: '충청/대전' },
  { name: '세종특별자치시', lat: 36.4800, lng: 127.2890, category: '충청/대전' },
  { name: '충청북도 청주시', lat: 36.6424, lng: 127.4890, category: '충청/대전' },
  { name: '충청북도 단양군', lat: 36.9845, lng: 128.3655, category: '충청/대전' },
  { name: '충청남도 천안시', lat: 36.8151, lng: 127.1139, category: '충청/대전' },
  { name: '충청남도 태안/보령', lat: 36.7456, lng: 126.2979, category: '충청/대전' },
  { name: '대구광역시', lat: 35.8714, lng: 128.6014, category: '경상/부산' },
  { name: '부산광역시', lat: 35.1796, lng: 129.0756, category: '경상/부산' },
  { name: '울산광역시', lat: 35.5384, lng: 129.3114, category: '경상/부산' },
  { name: '경상북도 경주시', lat: 35.8562, lng: 129.2247, category: '경상/부산' },
  { name: '경상북도 포항시', lat: 36.0190, lng: 129.3435, category: '경상/부산' },
  { name: '경상북도 안동시', lat: 36.5684, lng: 128.7294, category: '경상/부산' },
  { name: '경상남도 창원시', lat: 35.2280, lng: 128.6811, category: '경상/부산' },
  { name: '경상남도 거제/통영', lat: 34.8806, lng: 128.6211, category: '경상/부산' },
  { name: '광주광역시', lat: 35.1595, lng: 126.8526, category: '전라/여수' },
  { name: '전북특별자치도 전주시', lat: 35.8242, lng: 127.1480, category: '전라/여수' },
  { name: '전라남도 여수시', lat: 34.7604, lng: 127.6622, category: '전라/여수' },
  { name: '전라남도 순천시', lat: 34.9506, lng: 127.4872, category: '전라/여수' },
  { name: '전라남도 목포시', lat: 34.8118, lng: 126.3922, category: '전라/여수' },
  { name: '제주 제주시', lat: 33.4996, lng: 126.5312, category: '제주' },
  { name: '제주 서귀포시', lat: 33.2541, lng: 126.5601, category: '제주' },
];

export default function LocationSelectModal({
  isOpen,
  onClose,
  currentCoords,
  onSelectLocation,
  onResetGps,
  locationStatus,
}: LocationSelectModalProps) {
  // 탭 모드: 'presets' (전국 추천 거점) | 'map' (인터랙티브 지도 클릭) | 'custom' (임의 검색/좌표 직접지정)
  const [activeTab, setActiveTab] = useState<'presets' | 'map' | 'custom'>('presets');
  
  // 프리셋 검색 및 필터
  const [activeCategory, setActiveCategory] = useState<string>('ALL');
  const [searchQuery, setSearchQuery] = useState<string>('');

  // 임의 위치 직접 입력 상태
  const [customName, setCustomName] = useState<string>('');
  const [customLat, setCustomLat] = useState<string>(String(currentCoords.latitude || 37.5665));
  const [customLng, setCustomLng] = useState<string>(String(currentCoords.longitude || 126.9780));

  // 지도 클릭 인터랙션 상태
  const [mapPinLat, setMapPinLat] = useState<number>(currentCoords.latitude || 37.5665);
  const [mapPinLng, setMapPinLng] = useState<number>(currentCoords.longitude || 126.9780);
  const [mapPinName, setMapPinName] = useState<string>(currentCoords.addressName || '선택한 지점');
  const mapContainerRef = useRef<HTMLDivElement>(null);

  if (!isOpen) return null;

  const categories = ['ALL', '수도권', '강원/동해', '충청/대전', '경상/부산', '전라/여수', '제주'];

  // 검색어 및 카테고리에 따른 프리셋 필터링
  const filteredPresets = POPULAR_LOCATIONS.filter((preset) => {
    const matchCategory = activeCategory === 'ALL' || preset.category === activeCategory;
    const matchSearch =
      preset.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      preset.addressName.toLowerCase().includes(searchQuery.toLowerCase()) ||
      preset.description.toLowerCase().includes(searchQuery.toLowerCase()) ||
      preset.keywords.some((k) => k.toLowerCase().includes(searchQuery.toLowerCase()));
    return matchCategory && matchSearch;
  });

  // 가장 가까운 행정구역 명칭 찾기
  const findClosestRegionName = (lat: number, lng: number): string => {
    let nearest = KOREA_REGION_POINTS[0];
    let minDist = Infinity;
    for (const pt of KOREA_REGION_POINTS) {
      const d = Math.hypot(pt.lat - lat, pt.lng - lng);
      if (d < minDist) {
        minDist = d;
        nearest = pt;
      }
    }
    return `${nearest.name} 부근 (${lat.toFixed(4)}, ${lng.toFixed(4)})`;
  };

  // 지도 클릭 좌표 계산 (대한민국 지도 경위도 바운딩 박스 변환)
  // 대한민국 영역: 위도 33.1° ~ 38.6°, 경도 125.8° ~ 129.8°
  const handleMapClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!mapContainerRef.current) return;
    const rect = mapContainerRef.current.getBoundingClientRect();
    const xRatio = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    const yRatio = Math.max(0, Math.min(1, (e.clientY - rect.top) / rect.height));

    // Y축: 상단이 고위도(38.6°N), 하단이 저위도(33.1°N)
    const lat = 38.6 - yRatio * (38.6 - 33.1);
    // X축: 좌측이 서경(125.8°E), 우측이 동경(129.8°E)
    const lng = 125.8 + xRatio * (129.8 - 125.8);

    const roundedLat = parseFloat(lat.toFixed(6));
    const roundedLng = parseFloat(lng.toFixed(6));

    setMapPinLat(roundedLat);
    setMapPinLng(roundedLng);
    setMapPinName(findClosestRegionName(roundedLat, roundedLng));
  };

  // 지도에서 선택한 핀으로 위치 적용
  const handleApplyMapPin = () => {
    onSelectLocation(
      {
        latitude: mapPinLat,
        longitude: mapPinLng,
        addressName: mapPinName,
      },
      'custom'
    );
    onClose();
  };

  // 직접 좌표 폼 제출
  const handleApplyCustomCoords = (e: React.FormEvent) => {
    e.preventDefault();
    const lat = parseFloat(customLat);
    const lng = parseFloat(customLng);

    if (!isNaN(lat) && !isNaN(lng) && lat >= 33.0 && lat <= 39.0 && lng >= 124.0 && lng <= 132.0) {
      const finalName = customName.trim() || findClosestRegionName(lat, lng);
      onSelectLocation(
        {
          latitude: lat,
          longitude: lng,
          addressName: finalName,
        },
        'custom'
      );
      onClose();
    } else {
      alert('대한민국 범위 내의 유효한 위도(33.0 ~ 39.0)와 경도(124.0 ~ 132.0)를 입력해주세요.');
    }
  };

  // 퀵 칩 선택
  const handleQuickRegionSelect = (region: typeof KOREA_REGION_POINTS[0]) => {
    onSelectLocation(
      {
        latitude: region.lat,
        longitude: region.lng,
        addressName: `${region.name} 중심가`,
      },
      'preset'
    );
    onClose();
  };

  // 대한민국 지도 상의 핀 위치 % 계산
  const pinLeftPercent = Math.max(0, Math.min(100, ((mapPinLng - 125.8) / (129.8 - 125.8)) * 100));
  const pinTopPercent = Math.max(0, Math.min(100, ((38.6 - mapPinLat) / (38.6 - 33.1)) * 100));

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/70 backdrop-blur-sm animate-in fade-in duration-200">
      <div
        id="location-select-modal"
        className="relative w-full max-w-2xl bg-white rounded-2xl shadow-2xl border border-slate-200 overflow-hidden flex flex-col max-h-[92vh]"
      >
        {/* 모달 상단 헤더 */}
        <div className="flex items-center justify-between px-5 sm:px-6 py-4 border-b border-slate-100 bg-slate-50/90">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-blue-600/10 text-blue-600 flex items-center justify-center shadow-inner">
              <Compass className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-bold text-slate-800 text-base sm:text-lg">여행 거점 위치 자유 변경</h3>
              <p className="text-xs text-slate-500">전국 관광 명소, 지도 클릭 핀 지정 또는 임의 지명으로 탐색</p>
            </div>
          </div>
          <button
            id="close-location-modal"
            onClick={onClose}
            className="p-2 rounded-xl text-slate-400 hover:text-slate-700 hover:bg-slate-200/60 transition"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* 현재 위치 바 & GPS 복귀 버튼 */}
        <div className="px-5 sm:px-6 pt-4 pb-2 border-b border-slate-100 bg-slate-50/40">
          <div className="flex flex-wrap items-center justify-between gap-2.5 p-3 rounded-xl bg-white border border-slate-200 shadow-sm">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-7 h-7 rounded-lg bg-blue-600 text-white flex items-center justify-center shrink-0">
                <MapPin className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-1.5">
                  <span className="text-[11px] font-bold text-slate-700">현재 탐색 기준 위치</span>
                  <span className="text-[10px] px-1.5 py-0.2 rounded bg-slate-100 text-slate-500 font-mono">
                    {currentCoords.latitude.toFixed(3)}, {currentCoords.longitude.toFixed(3)}
                  </span>
                </div>
                <p className="text-xs text-slate-800 font-semibold truncate max-w-xs sm:max-w-md">
                  {currentCoords.addressName}
                </p>
              </div>
            </div>
            <button
              id="btn-switch-to-gps"
              onClick={() => {
                onResetGps();
                onClose();
              }}
              className="px-3 py-1.5 rounded-lg text-xs font-bold text-blue-600 bg-blue-50 hover:bg-blue-100 border border-blue-200 transition flex items-center gap-1.5 ml-auto shrink-0"
            >
              <Navigation className="w-3.5 h-3.5" />
              내 실시간 GPS로 복귀
            </button>
          </div>

          {/* 모드 전환 탭 */}
          <div className="flex items-center gap-1.5 mt-3 border-b border-slate-200">
            <button
              type="button"
              onClick={() => setActiveTab('presets')}
              className={`flex items-center gap-1.5 pb-2.5 px-3 text-xs font-bold transition border-b-2 ${
                activeTab === 'presets'
                  ? 'border-blue-600 text-blue-600'
                  : 'border-transparent text-slate-500 hover:text-slate-800'
              }`}
            >
              <Sparkles className="w-3.5 h-3.5" />
              추천 여행지 거점 ({POPULAR_LOCATIONS.length})
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('map')}
              className={`flex items-center gap-1.5 pb-2.5 px-3 text-xs font-bold transition border-b-2 ${
                activeTab === 'map'
                  ? 'border-blue-600 text-blue-600'
                  : 'border-transparent text-slate-500 hover:text-slate-800'
              }`}
            >
              <MapIcon className="w-3.5 h-3.5" />
              지도에서 직접 찍기
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('custom')}
              className={`flex items-center gap-1.5 pb-2.5 px-3 text-xs font-bold transition border-b-2 ${
                activeTab === 'custom'
                  ? 'border-blue-600 text-blue-600'
                  : 'border-transparent text-slate-500 hover:text-slate-800'
              }`}
            >
              <Globe className="w-3.5 h-3.5" />
              직접 검색 & 좌표 입력
            </button>
          </div>
        </div>

        {/* 탭 1: 추천 여행지 프리셋 목록 */}
        {activeTab === 'presets' && (
          <div className="flex flex-col flex-1 overflow-hidden">
            {/* 검색바 & 권역 필터 */}
            <div className="p-4 pb-2 space-y-3 bg-white border-b border-slate-100">
              <div className="relative">
                <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                <input
                  id="search-location-input"
                  type="text"
                  placeholder="지역명, 관광지, 지명 검색 (예: 제주, 해운대, 속초, 강남, 전주, 여수)..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full pl-9 pr-14 py-2.5 rounded-xl border border-slate-200 focus:border-blue-500 focus:ring-2 focus:ring-blue-100 outline-none text-xs text-slate-800 transition shadow-inner"
                />
                {searchQuery && (
                  <button
                    onClick={() => setSearchQuery('')}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 text-xs px-1.5 py-0.5 rounded"
                  >
                    지우기
                  </button>
                )}
              </div>

              {/* 권역별 탭 */}
              <div className="flex items-center gap-1.5 overflow-x-auto pb-1 scrollbar-none">
                {categories.map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setActiveCategory(cat)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors ${
                      activeCategory === cat
                        ? 'bg-slate-900 text-white shadow-sm'
                        : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                    }`}
                  >
                    {cat === 'ALL' ? '전국 전체' : cat}
                  </button>
                ))}
              </div>
            </div>

            {/* 프리셋 카드 목록 */}
            <div className="p-4 overflow-y-auto flex-1 max-h-[48vh] space-y-3">
              {filteredPresets.length === 0 ? (
                <div className="text-center py-12 space-y-3">
                  <p className="text-sm font-semibold text-slate-600">
                    "{searchQuery}"에 해당하는 기본 프리셋이 없습니다.
                  </p>
                  <p className="text-xs text-slate-400">
                    상단의 <strong>[지도에서 직접 찍기]</strong> 또는 <strong>[직접 검색 & 좌표 입력]</strong>을 통해 임의의 원하는 위치로 즉시 설정하실 수 있습니다.
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setCustomName(searchQuery);
                      setActiveTab('custom');
                    }}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold transition shadow-sm"
                  >
                    "{searchQuery}" 임의 위치로 직접 지정하기
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {filteredPresets.map((preset) => {
                    const isSelected =
                      Math.abs(currentCoords.latitude - preset.latitude) < 0.005 &&
                      Math.abs(currentCoords.longitude - preset.longitude) < 0.005;

                    return (
                      <button
                        key={preset.id}
                        id={`preset-${preset.id}`}
                        type="button"
                        onClick={() => {
                          onSelectLocation(
                            {
                              latitude: preset.latitude,
                              longitude: preset.longitude,
                              addressName: preset.addressName,
                            },
                            'preset'
                          );
                          onClose();
                        }}
                        className={`p-3.5 rounded-xl border text-left transition-all relative flex flex-col justify-between group cursor-pointer ${
                          isSelected
                            ? 'border-blue-500 bg-blue-50/60 ring-2 ring-blue-500/20 shadow-md'
                            : 'border-slate-200 hover:border-blue-400 hover:bg-slate-50 shadow-sm'
                        }`}
                      >
                        <div>
                          <div className="flex items-center justify-between mb-1">
                            <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-slate-100 text-slate-600 border border-slate-200">
                              {preset.regionBadge}
                            </span>
                            {isSelected && (
                              <span className="flex items-center gap-1 text-[10px] font-bold text-blue-600 bg-blue-100 px-2 py-0.5 rounded-full">
                                <Check className="w-3 h-3" /> 현재 선택됨
                              </span>
                            )}
                          </div>
                          <h4 className="font-bold text-slate-800 text-sm group-hover:text-blue-600 transition">
                            {preset.name}
                          </h4>
                          <p className="text-[11px] text-slate-500 line-clamp-1 mt-0.5">
                            {preset.addressName}
                          </p>
                          <p className="text-[11px] text-slate-600 line-clamp-2 mt-1.5 leading-relaxed bg-white/70 p-1.5 rounded-lg border border-slate-100">
                            {preset.description}
                          </p>
                        </div>

                        <div className="mt-3 pt-2 border-t border-slate-100 flex items-center justify-between text-[11px] text-slate-400 font-medium">
                          <span>주변 큐레이션 {preset.curatedSpots.length}곳</span>
                          <span className="text-blue-600 group-hover:translate-x-0.5 transition flex items-center gap-0.5 font-bold">
                            선택하기 <ChevronRight className="w-3 h-3" />
                          </span>
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        )}

        {/* 탭 2: 인터랙티브 지도 클릭 핀 지정 */}
        {activeTab === 'map' && (
          <div className="p-4 sm:p-5 flex flex-col flex-1 overflow-y-auto max-h-[60vh] space-y-3 bg-white">
            <div className="flex items-center justify-between bg-blue-50/70 p-3 rounded-xl border border-blue-100">
              <div className="flex items-center gap-2">
                <MapIcon className="w-4 h-4 text-blue-600 shrink-0" />
                <p className="text-xs text-blue-900 font-medium">
                  <strong>대한민국 지도 상에서 원하는 곳을 직접 클릭</strong>하면 좌표가 자동으로 계산됩니다.
                </p>
              </div>
            </div>

            {/* 인터랙티브 지도 뷰포트 */}
            <div
              id="interactive-korea-map"
              ref={mapContainerRef}
              onClick={handleMapClick}
              className="relative w-full h-72 sm:h-80 rounded-2xl bg-gradient-to-b from-sky-50 via-slate-100 to-indigo-50 border-2 border-dashed border-slate-300 overflow-hidden cursor-crosshair select-none shadow-inner flex items-center justify-center"
            >
              {/* 바다 배경 격자 패턴 */}
              <div
                className="absolute inset-0 opacity-15"
                style={{
                  backgroundImage: `radial-gradient(#3b82f6 1px, transparent 1px)`,
                  backgroundSize: '16px 16px',
                }}
              />

              {/* 한반도 SVG 실루엣 맵 */}
              <svg
                viewBox="0 0 400 450"
                className="w-full h-full max-h-full object-contain pointer-events-none drop-shadow-md opacity-90"
              >
                {/* 대한민국 본토 형상 */}
                <path
                  d="M 120,40 C 160,35 210,50 250,70 C 270,85 285,130 280,180 C 275,230 260,260 265,300 C 270,330 240,360 200,365 C 160,370 140,340 125,320 C 110,300 115,260 100,220 C 90,190 95,140 105,100 C 110,70 115,50 120,40 Z"
                  fill="#cbd5e1"
                  stroke="#64748b"
                  strokeWidth="2"
                />
                {/* 제주도 */}
                <ellipse cx="140" cy="405" rx="35" ry="18" fill="#cbd5e1" stroke="#64748b" strokeWidth="2" />
                {/* 울릉도/독도 */}
                <circle cx="340" cy="180" r="8" fill="#cbd5e1" stroke="#64748b" strokeWidth="1.5" />
                <circle cx="370" cy="195" r="4" fill="#cbd5e1" stroke="#64748b" strokeWidth="1" />

                {/* 주요 도시 랜드마크 라벨 */}
                <text x="140" y="95" className="text-[10px] font-bold fill-slate-700" textAnchor="middle">서울/경기</text>
                <text x="235" y="105" className="text-[10px] font-bold fill-slate-700" textAnchor="middle">강원(강릉/속초)</text>
                <text x="175" y="195" className="text-[10px] font-bold fill-slate-700" textAnchor="middle">충청(대전)</text>
                <text x="245" y="240" className="text-[10px] font-bold fill-slate-700" textAnchor="middle">경상(대구/경주)</text>
                <text x="250" y="295" className="text-[10px] font-bold fill-slate-700" textAnchor="middle">부산/울산</text>
                <text x="145" y="275" className="text-[10px] font-bold fill-slate-700" textAnchor="middle">전라(전주/광주)</text>
                <text x="200" y="325" className="text-[10px] font-bold fill-slate-700" textAnchor="middle">남해/여수</text>
                <text x="140" y="410" className="text-[9px] font-bold fill-slate-700" textAnchor="middle">제주도</text>
                <text x="340" y="170" className="text-[8px] font-bold fill-slate-600" textAnchor="middle">울릉도</text>
              </svg>

              {/* 실시간 클릭된 핀 마커 */}
              <div
                className="absolute -translate-x-1/2 -translate-y-full pointer-events-none transition-all duration-150 flex flex-col items-center"
                style={{
                  left: `${pinLeftPercent}%`,
                  top: `${pinTopPercent}%`,
                }}
              >
                <div className="bg-rose-600 text-white text-[10px] font-bold px-2 py-0.5 rounded-full shadow-lg whitespace-nowrap mb-0.5 animate-bounce">
                  📍 선택 지점
                </div>
                <div className="w-6 h-6 rounded-full bg-rose-500 border-2 border-white shadow-xl flex items-center justify-center text-white">
                  <div className="w-2 h-2 rounded-full bg-white animate-ping" />
                </div>
              </div>
            </div>

            {/* 선택된 좌표 및 적용 바 */}
            <div className="p-3.5 rounded-xl bg-slate-900 text-white flex flex-wrap items-center justify-between gap-3 shadow-lg">
              <div>
                <p className="text-[11px] text-slate-400">선택된 좌표 및 추정 위치</p>
                <p className="text-xs font-bold text-amber-300">{mapPinName}</p>
                <p className="text-[10px] text-slate-400 font-mono">
                  위도: {mapPinLat.toFixed(6)} | 경도: {mapPinLng.toFixed(6)}
                </p>
              </div>
              <button
                type="button"
                id="btn-apply-map-pin"
                onClick={handleApplyMapPin}
                className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold transition shadow-md flex items-center gap-1.5 ml-auto"
              >
                <Check className="w-4 h-4" />
                이 지점으로 위치 설정
              </button>
            </div>
          </div>
        )}

        {/* 탭 3: 임의 검색 및 좌표 직접 입력 */}
        {activeTab === 'custom' && (
          <div className="p-4 sm:p-6 flex flex-col flex-1 overflow-y-auto max-h-[60vh] space-y-4 bg-white">
            {/* 전국 30대 핵심 권역 원클릭 퀵 칩 */}
            <div className="space-y-2">
              <label className="text-xs font-bold text-slate-700 flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5 text-blue-600" />
                원클릭 주요 도시 & 여행지 즉시 선택
              </label>
              <div className="flex flex-wrap gap-1.5 max-h-36 overflow-y-auto p-2 bg-slate-50 rounded-xl border border-slate-200">
                {KOREA_REGION_POINTS.map((region) => (
                  <button
                    key={region.name}
                    type="button"
                    onClick={() => handleQuickRegionSelect(region)}
                    className="px-2.5 py-1 rounded-lg text-xs bg-white hover:bg-blue-50 hover:text-blue-600 text-slate-700 border border-slate-200 transition font-medium shadow-2xs"
                  >
                    {region.name}
                  </button>
                ))}
              </div>
            </div>

            {/* 수동 정밀 좌표 입력 폼 */}
            <form onSubmit={handleApplyCustomCoords} className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
                  <Sliders className="w-3.5 h-3.5 text-blue-600" />
                  원하는 위도 / 경도 직접 입력
                </span>
                <span className="text-[10px] text-slate-400">대한민국 영토 기준 (33~39, 124~132)</span>
              </div>

              <div className="space-y-2">
                <div>
                  <label className="block text-[11px] font-medium text-slate-600 mb-1">
                    위치 명칭 / 별칭 (선택)
                  </label>
                  <input
                    type="text"
                    placeholder="예: 우리집, 가평 캠핑장, 설악산 비선대..."
                    value={customName}
                    onChange={(e) => setCustomName(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs text-slate-800 outline-none focus:ring-2 focus:ring-blue-100 focus:border-blue-500"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <div>
                    <label className="block text-[11px] font-medium text-slate-600 mb-1">
                      위도 (Latitude, 33.0 ~ 38.9)
                    </label>
                    <input
                      type="number"
                      step="0.000001"
                      placeholder="37.566535"
                      value={customLat}
                      onChange={(e) => setCustomLat(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs text-slate-800 outline-none focus:ring-2 focus:ring-blue-100 focus:border-blue-500 font-mono"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-medium text-slate-600 mb-1">
                      경도 (Longitude, 124.0 ~ 132.0)
                    </label>
                    <input
                      type="number"
                      step="0.000001"
                      placeholder="126.977969"
                      value={customLng}
                      onChange={(e) => setCustomLng(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs text-slate-800 outline-none focus:ring-2 focus:ring-blue-100 focus:border-blue-500 font-mono"
                    />
                  </div>
                </div>
              </div>

              <div className="flex justify-end pt-2">
                <button
                  type="submit"
                  id="submit-custom-coords"
                  className="px-5 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold transition shadow flex items-center gap-1.5"
                >
                  <Check className="w-3.5 h-3.5" />
                  입력한 좌표로 즉시 적용
                </button>
              </div>
            </form>
          </div>
        )}

        {/* 모달 푸터 */}
        <div className="px-5 py-3 border-t border-slate-100 bg-slate-50 flex items-center justify-between text-xs text-slate-500">
          <span>* 위치를 변경하면 해당 지역의 실시간 날씨와 5km 내 명소가 즉시 로드됩니다.</span>
          <button
            type="button"
            onClick={onClose}
            className="px-3 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-100 text-slate-700 font-medium transition"
          >
            닫기
          </button>
        </div>
      </div>
    </div>
  );
}
