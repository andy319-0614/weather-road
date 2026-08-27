export type ContentTypeId = '12' | '14' | '28' | '38' | '39';

export type TourismSourceType =
  | 'tourapi'
  | 'kakao'
  | 'culture'
  | 'forest'
  | 'curated'
  | 'api';

export interface WeatherCondition {
  t1h: number; // 기온 (°C)
  rn1: number; // 1시간 강수량 (mm)
  pty: number; // 강수 형태 (0: 없음, 1: 비, 2: 비/눈, 3: 눈, 5: 빗방울, 6: 빗방울눈날림, 7: 눈날림)
  reh: number; // 습도 (%)
  wsd: number; // 풍속 (m/s)
  sky?: number; // 하늘 상태 (1: 맑음, 3: 구름많음, 4: 흐림)
  hour: number; // 0 ~ 23
  isNight: boolean; // 일몰 후 여부
}

export type WeatherThemeMode = 'sunny' | 'rain' | 'night' | 'heatwave' | 'snow' | 'cloudy';

export interface SituationMappingResult {
  themeMode: WeatherThemeMode;
  headerTitle: string;
  headerSubtitle: string;
  badgeText: string;
  primaryContentTypeIds: ContentTypeId[];
  excludedContentTypeIds: ContentTypeId[];
  searchKeywords?: string[];
  sortCriteria: 'distance' | 'popularity' | 'nightview';
  isPlanBRecommended: boolean;
  recommendationReason: string;
}

export interface TourItem {
  contentid: string;
  contenttypeid: ContentTypeId;
  title: string;
  addr1: string;
  addr2?: string;
  firstimage?: string;
  firstimage2?: string;
  mapx: number;
  mapy: number;
  dist: number; // 거리 (미터)
  tel?: string;
  cat1?: string;
  cat2?: string;
  cat3?: string;
  isIndoor?: boolean;
  tagList?: string[];
  
  // 하이브리드 출처 식별 및 메타데이터
  sourceType?: TourismSourceType;
  sourceProviderName?: string; // 예: "한국관광공사 TourAPI", "카카오 로컬", "문화데이터광장 (문체부)", "산림청·국립공원 (KNPS)"
  
  // 카카오 로컬 특화
  placeUrl?: string; // 카카오맵 장소 링크
  categoryName?: string; // 카카오 표준 카테고리 (예: 음식점 > 카페 > 테마카페)

  // 문화데이터광장 특화
  cultureFacilityType?: string; // 미술관, 박물관, 공연장, 도서관, 유적지
  admissionFee?: string;
  exhibitionInfo?: string;

  // 산림청 / 국립공원공단 특화
  trailDifficulty?: '쉬움' | '보통' | '어려움' | '전문가';
  trailLengthKm?: number;
  trailDurationMin?: number;
  forestType?: '국립공원' | '자연휴양림' | '치유의숲' | '국가수목원' | '숲길/등산로';
  weatherSafetyNotice?: string; // 예: "우천 시 미끄럼 및 낙석 주의 / 통제 가능"
  
  // 상세 정보 및 메타데이터 (TourAPI detailCommon1, detailIntro1 또는 큐레이션)
  overview?: string;
  homepage?: string;
  useTime?: string;
  restDate?: string;
  parking?: string;
  fee?: string;
  
  // 사용자 기록 & 축적 메타데이터
  isFavorite?: boolean;
  userRating?: number; // 1~5
  userNote?: string;
  accumulatedAt?: string;
}

export interface UserArchiveSpot extends TourItem {
  accumulatedAt: string;
  savedWeatherCondition?: string; // 예: "비/흐림 19°C"
  collectionTag?: 'rain_indoor' | 'night_view' | 'sunny_outdoor' | 'gourmet_cafe' | 'general' | 'forest_nature' | 'culture_art';
}

export interface ArchiveBackupData {
  version: string;
  exportedAt: string;
  totalCount: number;
  spots: UserArchiveSpot[];
  savedCourses: PlanBCourse[];
}

export interface PlanBCourse {
  id: string;
  title: string;
  description: string;
  totalDistanceKm: number;
  indoorCultureSpot: TourItem;
  indoorFoodSpot: TourItem;
  estimatedDurationHours: number;
  tips: string[];
}

export interface Coordinates {
  latitude: number;
  longitude: number;
  addressName?: string;
}

