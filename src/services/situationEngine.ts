/**
 * 상황 매핑 엔진 로직 (Situation Mapping Engine)
 * 기상 데이터(강수 코드, 기온, 시간 등)를 분석하여 TourAPI 쿼리 파라미터와
 * UI 상태, 큐레이션 전략으로 매핑하는 순수 함수(Pure Function) 모듈
 */

import {
  WeatherCondition,
  SituationMappingResult,
  ContentTypeId,
  WeatherThemeMode,
} from '../types/weatherTour';

export interface WeatherInputParams {
  pty: number; // 강수 형태 (0: 없음, 1: 비, 2: 비/눈, 3: 눈, 5: 빗방울, 6: 빗방울눈날림, 7: 눈날림)
  t1h: number; // 기온 (°C)
  hour: number; // 현재 시간 (0~23)
  sky?: number; // 하늘 상태 (1: 맑음, 3: 구름많음, 4: 흐림)
  rn1?: number; // 1시간 강수량 (mm)
  isNight?: boolean; // 수동 야간 플래그 (선택)
}

/**
 * 기상청 실황 데이터를 기반으로 관광지 추천 전략 및 TourAPI 파라미터를 도출하는 순수 함수
 */
export function mapWeatherToTourFilter(input: WeatherInputParams): SituationMappingResult {
  const { pty, t1h, hour } = input;
  const isNight = input.isNight ?? (hour >= 19 || hour < 6);
  const isRaining = [1, 2, 5, 6].includes(pty);
  const isSnowing = [3, 7].includes(pty);
  const isHeatwave = t1h >= 32;
  const isFreezing = t1h <= -5;

  // 1. 우천(Rain) 조건: 실내 문화시설(14), 쇼핑/실내몰(38), 카페/식당(39) 우선, 야외 자연관광지(12) 배제
  if (isRaining) {
    return {
      themeMode: 'rain',
      headerTitle: '빗방울 떨어지는 날, 감성 가득한 실내 로드',
      headerSubtitle: '비 걱정 없이 즐기는 도심 속 미술관과 아늑한 카페 큐레이션',
      badgeText: '우천 특화 · 실내 쾌적 모드',
      primaryContentTypeIds: ['14', '38', '39'],
      excludedContentTypeIds: ['12', '28'], // 야외 관광지, 레포츠 제외
      searchKeywords: ['미술관', '박물관', '실내', '전시회', '카페', '아쿠아리움'],
      sortCriteria: 'distance',
      isPlanBRecommended: true,
      recommendationReason: '현재 비가 내리고 있어 비에 젖지 않는 실내 문화·쇼핑·카페 중심 코스를 추천합니다.',
    };
  }

  // 2. 눈(Snow) 조건
  if (isSnowing) {
    return {
      themeMode: 'snow',
      headerTitle: '하얀 눈이 내리는 날, 낭만적인 겨울 쉼터',
      headerSubtitle: '따뜻한 실내 전시와 통유리 뷰가 아름다운 감성 공간',
      badgeText: '강설 특화 · 웜스팟 모드',
      primaryContentTypeIds: ['14', '39', '38'],
      excludedContentTypeIds: ['28'],
      searchKeywords: ['실내', '전망대', '온실', '카페', '전시'],
      sortCriteria: 'distance',
      isPlanBRecommended: true,
      recommendationReason: '눈과 추위를 피해 따뜻하고 쾌적하게 즐길 수 있는 실내 명소를 우선 추천합니다.',
    };
  }

  // 3. 일몰 후 야간(Night) 조건: 야경, 야시장, 루프탑, 야간 운영 문화재 우선
  if (isNight) {
    return {
      themeMode: 'night',
      headerTitle: '달빛 아래 반짝이는 도심의 밤, 야경 로드',
      headerSubtitle: '화려한 도시의 불빛과 낭만적인 밤 산책 명소',
      badgeText: '나이트 큐레이션 · 야경 스팟',
      primaryContentTypeIds: ['12', '14', '39'],
      excludedContentTypeIds: [],
      searchKeywords: ['야경', '야시장', '달빛', '전망대', '루프탑', '야간', '빛축제'],
      sortCriteria: 'nightview',
      isPlanBRecommended: false,
      recommendationReason: '일몰 후 시간대이므로 조명이 아름다운 야경 명소 및 밤의 분위기를 즐길 수 있는 핫스팟을 추천합니다.',
    };
  }

  // 4. 폭염(Heatwave) / 혹한 조건: 쾌적한 에어컨/난방 실내 복합공간
  if (isHeatwave) {
    return {
      themeMode: 'heatwave',
      headerTitle: '뜨거운 햇살을 피해 시원한 쿨스팟 투어',
      headerSubtitle: '쾌적한 에어컨 힐링! 대형 복합문화공간과 실내 쉼터',
      badgeText: '폭염 특화 · 쿨링 인스팟',
      primaryContentTypeIds: ['14', '38', '39'],
      excludedContentTypeIds: ['28'],
      searchKeywords: ['아쿠아리움', '쇼핑몰', '복합문화공간', '대형카페', '미술관'],
      sortCriteria: 'distance',
      isPlanBRecommended: true,
      recommendationReason: '낮 기온 32°C 이상의 폭염으로 야외 활동 대신 시원하고 쾌적한 실내 코스를 우선 배치합니다.',
    };
  }

  if (isFreezing) {
    return {
      themeMode: 'snow',
      headerTitle: '매서운 칼바람 피하는 웜스팟 힐링 로드',
      headerSubtitle: '따뜻한 온실, 북카페, 스파와 실내 체험 공간',
      badgeText: '혹한 특화 · 따뜻한 실내',
      primaryContentTypeIds: ['14', '38', '39'],
      excludedContentTypeIds: ['28', '12'],
      searchKeywords: ['온실', '스파', '북카페', '박물관', '실내'],
      sortCriteria: 'distance',
      isPlanBRecommended: true,
      recommendationReason: '영하의 추위를 피해 따뜻한 실내 문화 시설과 편안한 카페를 추천합니다.',
    };
  }

  // 5. 맑음/온화(Sunny/Clear) 조건: 12(관광지), 28(레포츠), 14(문화시설), 39(음식점)
  return {
    themeMode: 'sunny',
    headerTitle: '화창한 푸른 하늘, 떠나기 좋은 야외 투어',
    headerSubtitle: '자연의 청량함과 도심 명소를 온전히 만끽하는 코스',
    badgeText: '화창한 날씨 · 아웃도어 & 명소',
    primaryContentTypeIds: ['12', '28', '14', '39'],
    excludedContentTypeIds: [],
    searchKeywords: ['공원', '산책로', '전망대', '랜드마크', '숲길', '테라스'],
    sortCriteria: 'distance',
    isPlanBRecommended: false,
    recommendationReason: '날씨가 맑고 쾌적하여 야외 자연경관, 액티비티 및 인기 랜드마크 탐방을 적극 추천합니다.',
  };
}

/**
 * 카테고리 ID 및 키워드 매핑 헬퍼
 */
export const CONTENT_TYPE_LABELS: Record<ContentTypeId, { name: string; tag: string; color: string }> = {
  '12': { name: '자연·관광지', tag: '야외 명소', color: 'bg-emerald-500/10 text-emerald-700 border-emerald-200' },
  '14': { name: '문화시설', tag: '실내 문화', color: 'bg-indigo-500/10 text-indigo-700 border-indigo-200' },
  '28': { name: '레포츠', tag: '액티비티', color: 'bg-amber-500/10 text-amber-700 border-amber-200' },
  '38': { name: '쇼핑·몰', tag: '실내 쇼핑', color: 'bg-purple-500/10 text-purple-700 border-purple-200' },
  '39': { name: '음식점·카페', tag: '맛집 & 카페', color: 'bg-rose-500/10 text-rose-700 border-rose-200' },
};
