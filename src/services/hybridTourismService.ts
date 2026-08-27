/**
 * 하이브리드 관광 공공데이터 어그리게이션 서비스 (Hybrid Tourism Aggregator Engine)
 * src/services/hybridTourismService.ts
 *
 * 연동 대상:
 * 1. 한국관광공사 TourAPI 4.0 (위치기반, 키워드, 상세정보)
 * 2. 카카오 로컬 REST API (키워드/카테고리 장소 검색)
 * 3. 문화데이터광장 (문화체육관광부 한국문화정보원 KCISA - 전국 문화시설/공연전시)
 * 4. 산림청 / 국립공원공단 (KNPS - 자연휴양림, 탐방로, 치유의 숲, 수목원)
 * 5. 기상청 초단기실황 (기온, 강수, 풍속, 습도)
 */

import {
  Coordinates,
  TourItem,
  WeatherCondition,
  ContentTypeId,
  TourismSourceType,
} from '../types/weatherTour';
import {
  fetchLocationBasedTourSpots,
  searchTourByKeyword,
  fetchCurrentWeather,
  getStoredApiKeys,
  saveStoredApiKeys,
  calculateHaversineDistance,
} from './weatherTourService';
import { fetchKakaoLocalPlaces } from './kakaoLocalService';
import {
  fetchCultureDataSpots,
  getStoredCultureApiKey,
  saveStoredCultureApiKey,
} from './cultureDataService';
import {
  fetchForestAndParkSpots,
  getStoredForestApiKey,
  saveStoredForestApiKey,
} from './forestParkService';
import { autoAccumulateSpots } from './tourismArchiveService';

export interface HybridFetchOptions {
  coords: Coordinates;
  weather: WeatherCondition;
  sourceFilter?: 'ALL' | TourismSourceType;
  radiusMeter?: number;
  contentTypeIds?: ContentTypeId[];
}

export interface HybridFetchResult {
  spots: TourItem[];
  sourceCounts: {
    tourapi: number;
    kakao: number;
    culture: number;
    forest: number;
    curated: number;
  };
  activeSources: string[];
}

export interface HybridApiDiagnosticResult {
  tourapi: { ok: boolean; status: string; count?: number };
  kma: { ok: boolean; status: string; temp?: number };
  kakao: { ok: boolean; status: string; count?: number };
  culture: { ok: boolean; status: string; count?: number };
  forest: { ok: boolean; status: string; count?: number };
}

/**
 * 1. 하이브리드 통합 관광지 조회 (TourAPI + Kakao + Culture + Forest/KNPS)
 */
export async function fetchHybridTourismSpots(
  options: HybridFetchOptions
): Promise<HybridFetchResult> {
  const { coords, weather, sourceFilter = 'ALL', radiusMeter = 6000 } = options;

  // 병렬 비동기 조회 실행
  const [tourApiRes, kakaoRes, cultureRes, forestRes] = await Promise.allSettled([
    // 1) TourAPI 4.0
    fetchLocationBasedTourSpots({
      coords,
      radiusMeter,
      contentTypeIds: ['12', '14', '28', '38', '39'],
    }),
    // 2) 카카오 로컬 (주변 감성 카페 & 핫플)
    fetchKakaoLocalPlaces({
      coords,
      categoryCode: 'CE7',
      radiusMeter,
    }),
    // 3) 문화데이터광장 (전국 문화시설/미술관/박물관)
    fetchCultureDataSpots({
      coords,
      radiusMeter: radiusMeter * 1.5,
    }),
    // 4) 산림청 / 국립공원 (자연휴양림, 숲길, 수목원)
    fetchForestAndParkSpots({
      coords,
      weather,
    }),
  ]);

  const rawSpots: TourItem[] = [];
  const sourceCounts = {
    tourapi: 0,
    kakao: 0,
    culture: 0,
    forest: 0,
    curated: 0,
  };
  const activeSources: string[] = [];

  // 1) TourAPI 결과 병합
  if (tourApiRes.status === 'fulfilled') {
    const list = tourApiRes.value.spots;
    list.forEach((s) => {
      const source = s.sourceType === 'api' ? 'tourapi' : 'curated';
      const item: TourItem = {
        ...s,
        sourceType: source,
        sourceProviderName: source === 'tourapi' ? '한국관광공사 TourAPI 4.0' : '날씨로드 정밀 큐레이션',
      };
      rawSpots.push(item);
      if (source === 'tourapi') {
        sourceCounts.tourapi++;
        if (!activeSources.includes('한국관광공사 TourAPI 4.0')) activeSources.push('한국관광공사 TourAPI 4.0');
      } else {
        sourceCounts.curated++;
      }
    });
  }

  // 2) 카카오 로컬 결과 병합
  if (kakaoRes.status === 'fulfilled') {
    const list = kakaoRes.value.spots;
    list.forEach((s) => {
      rawSpots.push({
        ...s,
        sourceType: 'kakao',
        sourceProviderName: '카카오 로컬 (Kakao Local)',
      });
      sourceCounts.kakao++;
      if (!activeSources.includes('카카오 로컬')) activeSources.push('카카오 로컬');
    });
  }

  // 3) 문화데이터광장 결과 병합
  if (cultureRes.status === 'fulfilled') {
    const list = cultureRes.value.spots;
    list.forEach((s) => {
      rawSpots.push({
        ...s,
        sourceType: 'culture',
        sourceProviderName: '문화데이터광장 (문체부)',
      });
      sourceCounts.culture++;
      if (!activeSources.includes('문화데이터광장 (문체부)')) activeSources.push('문화데이터광장 (문체부)');
    });
  }

  // 4) 산림청 / 국립공원 결과 병합
  if (forestRes.status === 'fulfilled') {
    const list = forestRes.value.spots;
    list.forEach((s) => {
      rawSpots.push({
        ...s,
        sourceType: 'forest',
        sourceProviderName: '산림청·국립공원 (KNPS)',
      });
      sourceCounts.forest++;
      if (!activeSources.includes('산림청·국립공원 (KNPS)')) activeSources.push('산림청·국립공원 (KNPS)');
    });
  }

  // 중복 명소 제거 (Title 정규화 및 근접 좌표 매칭)
  const uniqueMap = new Map<string, TourItem>();
  for (const item of rawSpots) {
    const cleanTitle = item.title.replace(/\s+/g, '').toLowerCase().slice(0, 10);
    if (!uniqueMap.has(cleanTitle)) {
      uniqueMap.set(cleanTitle, item);
    }
  }

  let finalSpots = Array.from(uniqueMap.values());

  // 출처 필터 적용 (예: 특정 소스만 보고 싶을 때)
  if (sourceFilter !== 'ALL') {
    finalSpots = finalSpots.filter((s) => s.sourceType === sourceFilter);
  }

  // 거리순 기본 정렬
  finalSpots.sort((a, b) => a.dist - b.dist);

  // 통합 수신된 하이브리드 관광지 데이터 자동 축적
  autoAccumulateSpots(finalSpots, '하이브리드 다중 공공데이터 연동');

  return {
    spots: finalSpots,
    sourceCounts,
    activeSources,
  };
}

/**
 * 2. 하이브리드 전방위 통합 키워드 검색 (TourAPI + Kakao + Culture + Forest)
 */
export async function searchHybridTourismSpots(
  keyword: string,
  coords: Coordinates
): Promise<TourItem[]> {
  const [tourSearch, kakaoSearch, cultureList, forestList] = await Promise.allSettled([
    searchTourByKeyword(keyword, coords),
    fetchKakaoLocalPlaces({ coords, query: keyword, radiusMeter: 10000 }),
    fetchCultureDataSpots({ coords, radiusMeter: 20000 }),
    fetchForestAndParkSpots({ coords }),
  ]);

  const results: TourItem[] = [];

  if (tourSearch.status === 'fulfilled') {
    tourSearch.value.spots.forEach((s) => {
      results.push({
        ...s,
        sourceType: s.sourceType === 'api' ? 'tourapi' : 'curated',
        sourceProviderName: s.sourceType === 'api' ? '한국관광공사 TourAPI' : '정밀 큐레이션',
      });
    });
  }

  if (kakaoSearch.status === 'fulfilled') {
    kakaoSearch.value.spots.forEach((s) => {
      if (s.title.includes(keyword) || s.addr1.includes(keyword) || s.tagList?.some((t) => t.includes(keyword))) {
        results.push({ ...s, sourceType: 'kakao', sourceProviderName: '카카오 로컬' });
      }
    });
  }

  if (cultureList.status === 'fulfilled') {
    cultureList.value.spots.forEach((s) => {
      if (s.title.includes(keyword) || s.addr1.includes(keyword) || s.tagList?.some((t) => t.includes(keyword))) {
        results.push({ ...s, sourceType: 'culture', sourceProviderName: '문화데이터광장 (문체부)' });
      }
    });
  }

  if (forestList.status === 'fulfilled') {
    forestList.value.spots.forEach((s) => {
      if (s.title.includes(keyword) || s.addr1.includes(keyword) || s.tagList?.some((t) => t.includes(keyword))) {
        results.push({ ...s, sourceType: 'forest', sourceProviderName: '산림청·국립공원 (KNPS)' });
      }
    });
  }

  // 중복 제거
  const uniqueMap = new Map<string, TourItem>();
  for (const item of results) {
    const key = item.title.replace(/\s+/g, '').toLowerCase();
    if (!uniqueMap.has(key)) {
      uniqueMap.set(key, item);
    }
  }

  const finalResults = Array.from(uniqueMap.values()).sort((a, b) => a.dist - b.dist);
  autoAccumulateSpots(finalResults, `하이브리드 통합 검색 "${keyword}"`);
  return finalResults;
}

/**
 * 3. 5대 공공데이터 & API 실시간 진단 테스트 (Health Check)
 */
export async function testAllHybridApiConnections(
  keys: {
    tourApiKey: string;
    kmaApiKey: string;
    kakaoRestApiKey: string;
    cultureApiKey: string;
    forestApiKey: string;
  },
  coords: Coordinates
): Promise<HybridApiDiagnosticResult> {
  const result: HybridApiDiagnosticResult = {
    tourapi: { ok: false, status: '미입력 (큐레이션 모드)' },
    kma: { ok: false, status: '미입력 (시뮬레이션 모드)' },
    kakao: { ok: false, status: '미입력 (큐레이션 모드)' },
    culture: { ok: false, status: '미입력 (큐레이션 모드)' },
    forest: { ok: false, status: '미입력 (큐레이션 모드)' },
  };

  // 1) 기상청 API 테스트
  if (keys.kmaApiKey.trim()) {
    try {
      const res = await fetchCurrentWeather(coords, keys.kmaApiKey.trim());
      if (res.source === 'api') {
        result.kma = {
          ok: true,
          status: `정상 연동 성공 (${res.data.t1h}°C 실황 수신)`,
          temp: res.data.t1h,
        };
      } else {
        result.kma = { ok: false, status: `연동 실패: ${res.error || '응답 오류'}` };
      }
    } catch (e: any) {
      result.kma = { ok: false, status: `오류: ${e.message}` };
    }
  }

  // 2) 한국관광공사 TourAPI 4.0 테스트
  if (keys.tourApiKey.trim()) {
    try {
      const res = await fetchLocationBasedTourSpots({
        coords,
        serviceKey: keys.tourApiKey.trim(),
        radiusMeter: 3000,
      });
      if (res.source === 'api') {
        result.tourapi = {
          ok: true,
          status: `정상 연동 성공 (${res.spots.length}개 명소 수신)`,
          count: res.spots.length,
        };
      } else {
        result.tourapi = { ok: false, status: `연동 실패: ${res.error || '인증키 확인 필요'}` };
      }
    } catch (e: any) {
      result.tourapi = { ok: false, status: `오류: ${e.message}` };
    }
  }

  // 3) 카카오 로컬 REST API 테스트
  if (keys.kakaoRestApiKey.trim()) {
    try {
      const res = await fetchKakaoLocalPlaces({
        coords,
        apiKey: keys.kakaoRestApiKey.trim(),
        radiusMeter: 3000,
      });
      if (res.source === 'kakao') {
        result.kakao = {
          ok: true,
          status: `정상 연동 성공 (${res.spots.length}개 핫플레이스 수신)`,
          count: res.spots.length,
        };
      } else {
        result.kakao = { ok: false, status: '카카오 키 응답 확인 필요' };
      }
    } catch (e: any) {
      result.kakao = { ok: false, status: `오류: ${e.message}` };
    }
  }

  // 4) 문화데이터광장 API 테스트
  if (keys.cultureApiKey.trim()) {
    try {
      const res = await fetchCultureDataSpots({
        coords,
        serviceKey: keys.cultureApiKey.trim(),
      });
      if (res.source === 'culture') {
        result.culture = {
          ok: true,
          status: `정상 연동 성공 (${res.spots.length}개 문화시설 수신)`,
          count: res.spots.length,
        };
      } else {
        result.culture = { ok: false, status: '문화데이터광장 인증키 확인 필요' };
      }
    } catch (e: any) {
      result.culture = { ok: false, status: `오류: ${e.message}` };
    }
  }

  // 5) 산림청 / 국립공원 API 테스트
  if (keys.forestApiKey.trim()) {
    try {
      const res = await fetchForestAndParkSpots({
        coords,
        serviceKey: keys.forestApiKey.trim(),
      });
      if (res.source === 'forest') {
        result.forest = {
          ok: true,
          status: `정상 연동 성공 (${res.spots.length}개 휴양림/탐방로 수신)`,
          count: res.spots.length,
        };
      } else {
        result.forest = { ok: false, status: '산림청 인증키 확인 필요' };
      }
    } catch (e: any) {
      result.forest = { ok: false, status: `오류: ${e.message}` };
    }
  }

  return result;
}
