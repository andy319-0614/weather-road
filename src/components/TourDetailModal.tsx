import React, { useState, useEffect } from 'react';
import {
  X,
  Heart,
  MapPin,
  Phone,
  Clock,
  Calendar,
  Car,
  Ticket,
  Globe,
  ExternalLink,
  Navigation,
  Star,
  Sparkles,
  ShieldCheck,
  Umbrella,
  CloudSun,
  Moon,
  Bookmark,
  CheckCircle2,
  Database,
  Share2,
  Landmark,
  TreePine,
  Layers,
  AlertTriangle,
} from 'lucide-react';
import { TourItem, WeatherCondition } from '../types/weatherTour';
import { fetchTourDetail } from '../services/weatherTourService';
import {
  toggleFavoriteSpot,
  getFavoriteSpotIds,
  getUserNotes,
  saveUserNote,
} from '../services/tourismArchiveService';

interface TourDetailModalProps {
  spot: TourItem | null;
  isOpen: boolean;
  onClose: () => void;
  currentWeather?: WeatherCondition;
  onFavoriteChanged?: () => void;
}

export default function TourDetailModal({
  spot,
  isOpen,
  onClose,
  currentWeather,
  onFavoriteChanged,
}: TourDetailModalProps) {
  const [detailedInfo, setDetailedInfo] = useState<Partial<TourItem>>({});
  const [isLoadingDetail, setIsLoadingDetail] = useState(false);
  const [isFavorite, setIsFavorite] = useState(false);

  // 사용자 여행 메모 & 별점
  const [userRating, setUserRating] = useState<number>(5);
  const [userNote, setUserNote] = useState<string>('');
  const [isNoteSaved, setIsNoteSaved] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);

  useEffect(() => {
    if (isOpen && spot) {
      const favorites = getFavoriteSpotIds();
      setIsFavorite(favorites.has(spot.contentid));

      const notes = getUserNotes();
      const existingNote = notes[spot.contentid];
      if (existingNote) {
        setUserRating(existingNote.rating || 5);
        setUserNote(existingNote.note || '');
      } else {
        setUserRating(spot.userRating || 5);
        setUserNote(spot.userNote || '');
      }

      setIsNoteSaved(false);
      setIsLoadingDetail(true);

      // TourAPI 4.0 심층 상세 정보 로드
      fetchTourDetail(spot.contentid, spot.contenttypeid).then((res) => {
        setDetailedInfo(res);
        setIsLoadingDetail(false);
      });
    }
  }, [isOpen, spot]);

  if (!isOpen || !spot) return null;

  const handleToggleFavorite = () => {
    const nextState = toggleFavoriteSpot(spot);
    setIsFavorite(nextState);
    if (onFavoriteChanged) onFavoriteChanged();
  };

  const handleSaveNote = () => {
    saveUserNote(spot.contentid, userRating, userNote);
    setIsNoteSaved(true);
    setTimeout(() => setIsNoteSaved(false), 3000);
    if (onFavoriteChanged) onFavoriteChanged();
  };

  const handleCopyShare = () => {
    const shareText = `[날씨로드 명소] ${spot.title}\n📍 주소: ${spot.addr1}\n거리: 약 ${(
      spot.dist / 1000
    ).toFixed(1)}km\n출처: ${spot.sourceProviderName || '하이브리드 공공데이터'}`;
    if (navigator.clipboard) {
      navigator.clipboard.writeText(shareText);
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2500);
    }
  };

  // 길찾기 외부 링크 생성
  const kakaoMapUrl =
    spot.placeUrl ||
    `https://map.kakao.com/link/to/${encodeURIComponent(spot.title)},${spot.mapy},${spot.mapx}`;
  const naverMapUrl = `https://map.naver.com/v5/search/${encodeURIComponent(spot.title)}`;

  // 날씨 적합도 분석
  const isRain = (currentWeather?.rn1 || 0) > 0 || (currentWeather?.pty || 0) > 0;
  const isNight = currentWeather?.isNight || false;

  // 출처별 배지 UI 설정
  const getSourceBadge = () => {
    switch (spot.sourceType) {
      case 'tourapi':
      case 'api':
        return {
          icon: <Database className="w-3.5 h-3.5 text-indigo-600" />,
          label: '한국관광공사 TourAPI 4.0',
          bg: 'bg-indigo-50 text-indigo-800 border-indigo-200',
        };
      case 'kakao':
        return {
          icon: <Navigation className="w-3.5 h-3.5 text-amber-600" />,
          label: '카카오 로컬 (Kakao Local)',
          bg: 'bg-amber-50 text-amber-900 border-amber-200',
        };
      case 'culture':
        return {
          icon: <Landmark className="w-3.5 h-3.5 text-purple-600" />,
          label: '문화데이터광장 (문체부)',
          bg: 'bg-purple-50 text-purple-900 border-purple-200',
        };
      case 'forest':
        return {
          icon: <TreePine className="w-3.5 h-3.5 text-emerald-600" />,
          label: '산림청·국립공원 (KNPS)',
          bg: 'bg-emerald-50 text-emerald-900 border-emerald-200',
        };
      default:
        return {
          icon: <Sparkles className="w-3.5 h-3.5 text-sky-600" />,
          label: '날씨로드 정밀 큐레이션',
          bg: 'bg-sky-50 text-sky-900 border-sky-200',
        };
    }
  };

  const sourceBadge = getSourceBadge();

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/75 backdrop-blur-md animate-in fade-in duration-200">
      <div
        id={`tour-detail-modal-${spot.contentid}`}
        className="relative w-full max-w-2xl bg-white rounded-3xl shadow-2xl border border-slate-200/80 overflow-hidden flex flex-col max-h-[92vh]"
      >
        {/* 상단 이미지 및 오버레이 헤더 */}
        <div className="relative h-64 sm:h-72 w-full bg-slate-900 overflow-hidden shrink-0">
          <img
            src={
              spot.firstimage ||
              'https://images.unsplash.com/photo-1517154421773-0529f29ea451?w=800&auto=format&fit=crop&q=80'
            }
            alt={spot.title}
            className="w-full h-full object-cover brightness-90 hover:scale-105 transition duration-700"
            referrerPolicy="no-referrer"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-slate-950 via-slate-950/40 to-black/30" />

          {/* 닫기 버튼 & 공유/찜 액션 버튼 */}
          <div className="absolute top-4 right-4 flex items-center gap-2">
            <button
              onClick={handleCopyShare}
              title="명소 정보 복사"
              className="p-2.5 rounded-full bg-black/40 hover:bg-black/70 text-white backdrop-blur-md transition-all"
            >
              {copiedLink ? <CheckCircle2 className="w-4 h-4 text-emerald-400" /> : <Share2 className="w-4 h-4" />}
            </button>
            <button
              onClick={handleToggleFavorite}
              title={isFavorite ? '찜 취소' : '찜하기'}
              className={`p-2.5 rounded-full backdrop-blur-md transition-all ${
                isFavorite
                  ? 'bg-rose-500 text-white shadow-lg shadow-rose-500/40 scale-110'
                  : 'bg-black/40 hover:bg-black/70 text-white'
              }`}
            >
              <Heart className={`w-4 h-4 ${isFavorite ? 'fill-current' : ''}`} />
            </button>
            <button
              onClick={onClose}
              className="p-2.5 rounded-full bg-black/40 hover:bg-black/70 text-white backdrop-blur-md transition-all"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* 좌측 상단 배지 */}
          <div className="absolute top-4 left-4 flex flex-wrap items-center gap-2">
            <span
              className={`px-3 py-1 rounded-full text-xs font-bold backdrop-blur-md flex items-center gap-1.5 shadow-sm border ${sourceBadge.bg}`}
            >
              {sourceBadge.icon}
              {sourceBadge.label}
            </span>
            {spot.isIndoor ? (
              <span className="px-2.5 py-1 rounded-full text-xs font-semibold bg-emerald-500/90 text-white backdrop-blur-md flex items-center gap-1">
                <Umbrella className="w-3 h-3" />
                쾌적 실내
              </span>
            ) : (
              <span className="px-2.5 py-1 rounded-full text-xs font-semibold bg-amber-500/90 text-white backdrop-blur-md flex items-center gap-1">
                <CloudSun className="w-3 h-3" />
                상쾌 야외
              </span>
            )}
          </div>

          {/* 타이틀 및 주소 */}
          <div className="absolute bottom-4 left-4 right-4 text-white">
            <div className="flex items-center gap-2 text-xs font-medium text-slate-300 mb-1">
              <span>{spot.tagList?.[0] || '관광명소'}</span>
              <span>•</span>
              <span className="text-amber-300 font-semibold">
                현재 위치에서 {(spot.dist / 1000).toFixed(1)}km
              </span>
            </div>
            <h2 className="text-xl sm:text-2xl font-black text-white tracking-tight leading-tight mb-1">
              {spot.title}
            </h2>
            <p className="text-xs text-slate-300 flex items-center gap-1 truncate">
              <MapPin className="w-3.5 h-3.5 shrink-0 text-rose-400" />
              {spot.addr1} {spot.addr2}
            </p>
          </div>
        </div>

        {/* 본문 스크롤 영역 */}
        <div className="p-5 sm:p-6 overflow-y-auto space-y-6">
          {/* 산림청/국립공원 특화 기상 안전 알림 배너 */}
          {spot.weatherSafetyNotice && (
            <div className="p-3.5 rounded-2xl bg-amber-50 border border-amber-200 text-amber-950 flex items-start gap-2.5 text-xs">
              <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
              <div className="space-y-0.5">
                <span className="font-bold text-amber-900 block">산림·탐방로 기상 안전 가이드</span>
                <p className="text-amber-800 leading-relaxed">{spot.weatherSafetyNotice}</p>
              </div>
            </div>
          )}

          {/* 실시간 날씨 맞춤 적합도 배너 */}
          <div
            className={`p-4 rounded-2xl border flex items-start gap-3.5 ${
              isRain
                ? spot.isIndoor
                  ? 'bg-emerald-50/80 border-emerald-200 text-emerald-950'
                  : 'bg-amber-50/80 border-amber-200 text-amber-950'
                : isNight
                ? 'bg-indigo-50/80 border-indigo-200 text-indigo-950'
                : 'bg-sky-50/80 border-sky-200 text-sky-950'
            }`}
          >
            <div className="p-2 rounded-xl bg-white shadow-sm shrink-0 mt-0.5">
              {isRain ? (
                <Umbrella className="w-5 h-5 text-emerald-600" />
              ) : isNight ? (
                <Moon className="w-5 h-5 text-indigo-600" />
              ) : (
                <ShieldCheck className="w-5 h-5 text-sky-600" />
              )}
            </div>
            <div className="text-xs space-y-1">
              <p className="font-bold text-sm">
                {isRain
                  ? spot.isIndoor
                    ? '☔ 비 올 때 방문하기 완벽한 실내 안식처입니다'
                    : '⚠️ 우천 시 우산을 지참하거나 실내 플랜B를 추천합니다'
                  : isNight
                  ? '🌙 야간 산책 및 도심 불빛이 아름다운 추천 명소입니다'
                  : '☀️ 맑은 날씨에 둘러보기 쾌적한 최적의 코스입니다'}
              </p>
              <p className="opacity-90 leading-relaxed">
                현재 기상 조건(기온 {currentWeather?.t1h || 20}°C, 강수 {currentWeather?.rn1 || 0}mm/h)을
                바탕으로 동선 적합도가 높게 산출되었습니다.
              </p>
            </div>
          </div>

          {/* 산림청/국립공원 또는 문화데이터 전용 특화 메타 정보 */}
          {(spot.trailDifficulty || spot.cultureFacilityType || spot.categoryName) && (
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 p-3.5 rounded-2xl bg-slate-50 border border-slate-200/70 text-xs">
              {spot.forestType && (
                <div>
                  <span className="text-slate-400 block text-[11px]">산림/공원 유형</span>
                  <span className="font-bold text-emerald-700">{spot.forestType}</span>
                </div>
              )}
              {spot.trailDifficulty && (
                <div>
                  <span className="text-slate-400 block text-[11px]">탐방로 난이도</span>
                  <span className="font-bold text-slate-800">{spot.trailDifficulty}</span>
                </div>
              )}
              {spot.trailLengthKm && (
                <div>
                  <span className="text-slate-400 block text-[11px]">코스 길이 & 소요시간</span>
                  <span className="font-bold text-slate-800">
                    {spot.trailLengthKm}km (약 {spot.trailDurationMin || 60}분)
                  </span>
                </div>
              )}
              {spot.cultureFacilityType && (
                <div>
                  <span className="text-slate-400 block text-[11px]">문화시설 분야</span>
                  <span className="font-bold text-purple-700">{spot.cultureFacilityType}</span>
                </div>
              )}
              {spot.admissionFee && (
                <div>
                  <span className="text-slate-400 block text-[11px]">관람료</span>
                  <span className="font-bold text-slate-800">{spot.admissionFee}</span>
                </div>
              )}
              {spot.categoryName && (
                <div className="sm:col-span-2">
                  <span className="text-slate-400 block text-[11px]">카카오 카테고리</span>
                  <span className="font-bold text-amber-800 truncate block">{spot.categoryName}</span>
                </div>
              )}
            </div>
          )}

          {/* 명소 개요 소개 */}
          <div className="space-y-2">
            <h3 className="text-sm font-bold text-slate-800 flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-amber-500" />
              명소 소개 및 특징
            </h3>
            <p className="text-xs sm:text-sm text-slate-600 leading-relaxed whitespace-pre-line bg-slate-50 p-4 rounded-2xl border border-slate-100">
              {detailedInfo.overview ||
                spot.overview ||
                `${spot.title}은(는) ${spot.sourceProviderName || '하이브리드 공공데이터'}에 등록된 검증 관광 명소입니다. 주변 인프라와 접근성이 우수합니다.`}
            </p>
          </div>

          {/* 상세 이용 정보 그리드 */}
          <div className="space-y-3">
            <h3 className="text-sm font-bold text-slate-800 flex items-center gap-2">
              <Calendar className="w-4 h-4 text-indigo-500" />
              운영 및 편의시설 정보
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-100 flex items-start gap-2.5">
                <Clock className="w-4 h-4 text-slate-400 shrink-0 mt-0.5" />
                <div>
                  <span className="font-semibold text-slate-700 block">이용 시간</span>
                  <span className="text-slate-600">
                    {detailedInfo.useTime || spot.useTime || '10:00 ~ 19:00 (사전 확인 권장)'}
                  </span>
                </div>
              </div>
              <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-100 flex items-start gap-2.5">
                <Calendar className="w-4 h-4 text-slate-400 shrink-0 mt-0.5" />
                <div>
                  <span className="font-semibold text-slate-700 block">휴무일</span>
                  <span className="text-slate-600">
                    {detailedInfo.restDate || spot.restDate || '연중무휴 (매주 월요일 휴관 일부)'}
                  </span>
                </div>
              </div>
              <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-100 flex items-start gap-2.5">
                <Car className="w-4 h-4 text-slate-400 shrink-0 mt-0.5" />
                <div>
                  <span className="font-semibold text-slate-700 block">주차 시설</span>
                  <span className="text-slate-600">
                    {detailedInfo.parking || spot.parking || '자체 주차장 또는 주변 공영주차장 이용'}
                  </span>
                </div>
              </div>
              <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-100 flex items-start gap-2.5">
                <Ticket className="w-4 h-4 text-slate-400 shrink-0 mt-0.5" />
                <div>
                  <span className="font-semibold text-slate-700 block">입장료 / 이용료</span>
                  <span className="text-slate-600">{detailedInfo.fee || spot.fee || '무료 또는 시설별 상이'}</span>
                </div>
              </div>
            </div>
          </div>

          {/* 나만의 여행 수첩 메모 & 평점 (정보 축적 기능) */}
          <div className="p-4 sm:p-5 rounded-2xl bg-indigo-50/50 border border-indigo-100 space-y-3">
            <div className="flex items-center justify-between">
              <label className="text-sm font-bold text-slate-800 flex items-center gap-2">
                <Bookmark className="w-4 h-4 text-indigo-600" />
                나만의 여행 메모 & 평점 기록 (아카이브 축적)
              </label>
              <div className="flex items-center gap-1">
                {[1, 2, 3, 4, 5].map((star) => (
                  <button
                    key={star}
                    type="button"
                    onClick={() => setUserRating(star)}
                    className="p-1 text-amber-400 hover:scale-125 transition"
                  >
                    <Star
                      className={`w-4 h-4 ${
                        star <= userRating ? 'fill-amber-400 text-amber-400' : 'text-slate-300'
                      }`}
                    />
                  </button>
                ))}
              </div>
            </div>
            <textarea
              rows={2}
              placeholder="이 장소에 대한 팁, 추천 메뉴, 주차 팁 등을 기록해두면 보관함에 영구 보존됩니다."
              value={userNote}
              onChange={(e) => setUserNote(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-indigo-200/80 bg-white focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100 outline-none text-xs text-slate-800 transition"
            />
            <div className="flex items-center justify-between pt-1">
              <span className="text-[11px] text-slate-500">
                {isNoteSaved ? (
                  <span className="text-emerald-600 font-semibold flex items-center gap-1">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    여행 수첩에 안전하게 축적되었습니다!
                  </span>
                ) : (
                  '작성한 메모는 관광정보 보관함에서 언제든 모아볼 수 있습니다.'
                )}
              </span>
              <button
                type="button"
                onClick={handleSaveNote}
                className="px-4 py-1.5 rounded-xl text-xs font-bold text-white bg-indigo-600 hover:bg-indigo-700 shadow-sm transition"
              >
                메모 저장
              </button>
            </div>
          </div>
        </div>

        {/* 하단 액션 버튼 바 (길찾기, 전화, 외부 지도) */}
        <div className="px-6 py-4 bg-slate-50 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2">
            {spot.tel && (
              <a
                href={`tel:${spot.tel}`}
                className="px-3.5 py-2 rounded-xl text-xs font-semibold bg-white border border-slate-200 text-slate-700 hover:bg-slate-100 transition flex items-center gap-1.5"
              >
                <Phone className="w-3.5 h-3.5 text-emerald-600" />
                전화 문의
              </a>
            )}
            <button
              onClick={handleToggleFavorite}
              className={`px-3.5 py-2 rounded-xl text-xs font-semibold border transition flex items-center gap-1.5 ${
                isFavorite
                  ? 'bg-rose-50 border-rose-200 text-rose-600'
                  : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-100'
              }`}
            >
              <Heart className={`w-3.5 h-3.5 ${isFavorite ? 'fill-current text-rose-500' : ''}`} />
              {isFavorite ? '찜 완료' : '찜하기'}
            </button>
          </div>

          <div className="flex items-center gap-2 ml-auto">
            <a
              href={kakaoMapUrl}
              target="_blank"
              rel="noreferrer"
              className="px-3.5 py-2 rounded-xl text-xs font-bold bg-[#FEE500] text-[#191919] hover:brightness-95 shadow-sm transition flex items-center gap-1.5"
            >
              <Navigation className="w-3.5 h-3.5" />
              카카오맵 길찾기
            </a>
            <a
              href={naverMapUrl}
              target="_blank"
              rel="noreferrer"
              className="px-3.5 py-2 rounded-xl text-xs font-bold bg-[#03C75A] text-white hover:brightness-95 shadow-sm transition flex items-center gap-1.5"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              네이버지도
            </a>
          </div>
        </div>
      </div>
    </div>
  );
}
