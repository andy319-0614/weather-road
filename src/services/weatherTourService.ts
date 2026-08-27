/**
 * TourAPI 4.0 & 기상청 초단기실황 & 카카오 로컬 API 연동 서비스 모듈
 * weatherTourService.ts
 */

import {
  WeatherCondition,
  TourItem,
  ContentTypeId,
  Coordinates,
} from '../types/weatherTour';
import { POPULAR_LOCATIONS } from '../data/popularLocations';
import { autoAccumulateSpots } from './tourismArchiveService';

// 서울시청 기본 좌표 (GPS 차단 시 Fallback)
export const DEFAULT_COORDINATES: Coordinates = {
  latitude: 37.566535,
  longitude: 126.977969,
  addressName: '서울특별시 중구 태평로1가 (서울시청 & 광화문)',
};

export const API_KEY_STORAGE = {
  TOUR_API_KEY: 'WEATHER_ROAD_TOUR_API_KEY',
  KMA_API_KEY: 'WEATHER_ROAD_KMA_API_KEY',
  KAKAO_REST_API_KEY: 'WEATHER_ROAD_KAKAO_REST_API_KEY',
};

export interface StoredApiKeys {
  tourApiKey: string;
  kmaApiKey: string;
  kakaoRestApiKey: string;
}

export function getStoredApiKeys(): StoredApiKeys {
  if (typeof window === 'undefined') {
    return { tourApiKey: '', kmaApiKey: '', kakaoRestApiKey: '' };
  }
  return {
    tourApiKey: localStorage.getItem(API_KEY_STORAGE.TOUR_API_KEY) || '',
    kmaApiKey: localStorage.getItem(API_KEY_STORAGE.KMA_API_KEY) || '',
    kakaoRestApiKey: localStorage.getItem(API_KEY_STORAGE.KAKAO_REST_API_KEY) || '',
  };
}

export function saveStoredApiKeys(tourApiKey: string, kmaApiKey: string, kakaoRestApiKey?: string) {
  if (typeof window !== 'undefined') {
    localStorage.setItem(API_KEY_STORAGE.TOUR_API_KEY, tourApiKey.trim());
    localStorage.setItem(API_KEY_STORAGE.KMA_API_KEY, kmaApiKey.trim());
    if (kakaoRestApiKey !== undefined) {
      localStorage.setItem(API_KEY_STORAGE.KAKAO_REST_API_KEY, kakaoRestApiKey.trim());
    }
  }
}

/**
 * 카테고리별 고화질 대체 플레이스홀더 이미지 (firstimage 누락 시 적용)
 */
export const PLACEHOLDER_IMAGES: Record<ContentTypeId, string[]> = {
  '12': [
    'https://images.unsplash.com/photo-1517154421773-0529f29ea451?w=800&auto=format&fit=crop&q=80',
    'https://images.unsplash.com/photo-1548115184-bc6544d06a58?w=800&auto=format&fit=crop&q=80',
  ],
  '14': [
    'https://images.unsplash.com/photo-1566127444979-b3d2b654e3d7?w=800&auto=format&fit=crop&q=80',
    'https://images.unsplash.com/photo-1582555172866-f73bb12a2ab3?w=800&auto=format&fit=crop&q=80',
  ],
  '28': [
    'https://images.unsplash.com/photo-1534438327276-14e5300c3a48?w=800&auto=format&fit=crop&q=80',
    'https://images.unsplash.com/photo-1502680390469-be75c86b636f?w=800&auto=format&fit=crop&q=80',
  ],
  '38': [
    'https://images.unsplash.com/photo-1519567241046-7f570eee3ce6?w=800&auto=format&fit=crop&q=80',
    'https://images.unsplash.com/photo-1567401893414-76b7b1e5a7a5?w=800&auto=format&fit=crop&q=80',
  ],
  '39': [
    'https://images.unsplash.com/photo-1554118811-1e0d58224f24?w=800&auto=format&fit=crop&q=80',
    'https://images.unsplash.com/photo-1501339847302-ac426a4a7cbb?w=800&auto=format&fit=crop&q=80',
  ],
};

export function getFallbackImage(contentTypeId: ContentTypeId, idSeed: string = '1'): string {
  const images = PLACEHOLDER_IMAGES[contentTypeId] || PLACEHOLDER_IMAGES['12'];
  const index = Math.abs(idSeed.split('').reduce((acc, char) => acc + char.charCodeAt(0), 0)) % images.length;
  return images[index];
}

/**
 * 기상청 LCC DFS 위경도 -> 격자(X, Y) 좌표 변환 알고리즘
 */
export interface GridCoord {
  nx: number;
  ny: number;
}

export function convertLatLngToGrid(lat: number, lng: number): GridCoord {
  const RE = 6371.00877; // 지구 반경(km)
  const GRID = 5.0; // 격자 간격(km)
  const SLAT1 = 30.0; // 투영 위도1(degree)
  const SLAT2 = 60.0; // 투영 위도2(degree)
  const OLON = 126.0; // 기준점 경도(degree)
  const OLAT = 38.0; // 기준점 위도(degree)
  const XO = 43; // 기준점 X좌표(GRID)
  const YO = 136; // 기본점 Y좌표(GRID)

  const DEGRAD = Math.PI / 180.0;

  const re = RE / GRID;
  const slat1 = SLAT1 * DEGRAD;
  const slat2 = SLAT2 * DEGRAD;
  const olon = OLON * DEGRAD;
  const olat = OLAT * DEGRAD;

  let sn = Math.tan(Math.PI * 0.25 + slat2 * 0.5) / Math.tan(Math.PI * 0.25 + slat1 * 0.5);
  sn = Math.log(Math.cos(slat1) / Math.cos(slat2)) / Math.log(sn);
  let sf = Math.tan(Math.PI * 0.25 + slat1 * 0.5);
  sf = (Math.pow(sf, sn) * Math.cos(slat1)) / sn;
  let ro = Math.tan(Math.PI * 0.25 + olat * 0.5);
  ro = (re * sf) / Math.pow(ro, sn);

  let ra = Math.tan(Math.PI * 0.25 + lat * DEGRAD * 0.5);
  ra = (re * sf) / Math.pow(ra, sn);
  let theta = lng * DEGRAD - olon;
  if (theta > Math.PI) theta -= 2.0 * Math.PI;
  if (theta < -Math.PI) theta += 2.0 * Math.PI;
  theta *= sn;

  const nx = Math.floor(ra * Math.sin(theta) + XO + 0.5);
  const ny = Math.floor(ro - ra * Math.cos(theta) + YO + 0.5);

  return { nx, ny };
}

/**
 * 1. 기상청 초단기실황 API 비동기 조회 함수
 */
export async function fetchCurrentWeather(
  coords: Coordinates,
  serviceKey?: string
): Promise<{ data: WeatherCondition; source: 'api' | 'simulation'; error?: string }> {
  const { nx, ny } = convertLatLngToGrid(coords.latitude, coords.longitude);
  const now = new Date();
  
  let baseDateObj = new Date(now.getTime());
  if (baseDateObj.getMinutes() < 45) {
    baseDateObj.setHours(baseDateObj.getHours() - 1);
  }
  
  const baseDate = baseDateObj.toISOString().slice(0, 10).replace(/-/g, '');
  const baseTime = String(baseDateObj.getHours()).padStart(2, '0') + '00';
  const currentHour = now.getHours();
  const isNight = currentHour >= 19 || currentHour < 6;

  const effectiveKey = serviceKey || getStoredApiKeys().kmaApiKey;
  if (effectiveKey && effectiveKey.trim().length > 5) {
    try {
      const url = `https://apis.data.go.kr/1360000/VilageFcstInfoService_2.0/getUltraSrtNcst?serviceKey=${encodeURIComponent(
        effectiveKey.trim()
      )}&numOfRows=10&pageNo=1&dataType=JSON&base_date=${baseDate}&base_time=${baseTime}&nx=${nx}&ny=${ny}`;

      const response = await fetch(url);
      if (response.ok) {
        const data = await response.json();
        const items = data.response?.body?.items?.item;

        if (items && Array.isArray(items)) {
          let t1h = 21.5;
          let rn1 = 0;
          let pty = 0;
          let reh = 55;
          let wsd = 1.8;

          for (const item of items) {
            if (item.category === 'T1H') t1h = parseFloat(item.obsrValue);
            if (item.category === 'RN1') rn1 = parseFloat(item.obsrValue);
            if (item.category === 'PTY') pty = parseInt(item.obsrValue, 10);
            if (item.category === 'REH') reh = parseFloat(item.obsrValue);
            if (item.category === 'WSD') wsd = parseFloat(item.obsrValue);
          }

          return {
            source: 'api',
            data: {
              t1h,
              rn1,
              pty,
              reh,
              wsd,
              hour: currentHour,
              isNight,
            },
          };
        }
      }
    } catch (err: any) {
      console.warn('기상청 API 실시간 호출 실패, 시뮬레이션 날씨로 대체합니다:', err);
      return {
        source: 'simulation',
        error: err.message || '기상청 API 응답 오류',
        data: {
          t1h: currentHour >= 12 && currentHour <= 16 ? 24.2 : isNight ? 18.5 : 20.8,
          rn1: 0,
          pty: 0,
          reh: 60,
          wsd: 2.0,
          hour: currentHour,
          isNight,
        },
      };
    }
  }

  // 실시간 기본/시뮬레이션 기상 상태 반환
  return {
    source: 'simulation',
    data: {
      t1h: currentHour >= 12 && currentHour <= 16 ? 24.2 : isNight ? 18.5 : 20.8,
      rn1: 0,
      pty: 0,
      reh: 62,
      wsd: 2.1,
      hour: currentHour,
      isNight,
    },
  };
}

/**
 * 2. 한국관광공사 TourAPI 4.0 위치기반 관광정보 조회 (`locationBasedList1`)
 */
export interface FetchTourParams {
  coords: Coordinates;
  radiusMeter?: number;
  contentTypeIds?: ContentTypeId[];
  serviceKey?: string;
}

export async function fetchLocationBasedTourSpots(
  params: FetchTourParams
): Promise<{ spots: TourItem[]; source: 'api' | 'curated'; error?: string }> {
  const { coords, radiusMeter = 5000, contentTypeIds, serviceKey } = params;
  const mapX = coords.longitude;
  const mapY = coords.latitude;
  const effectiveKey = serviceKey || getStoredApiKeys().tourApiKey;

  // 실제 TourAPI 키가 있는 경우 공공데이터포털 호출
  if (effectiveKey && effectiveKey.trim().length > 5) {
    try {
      const results: TourItem[] = [];
      const typesToFetch = contentTypeIds && contentTypeIds.length > 0 ? contentTypeIds : (['12', '14', '38', '39', '28'] as ContentTypeId[]);

      for (const cTypeId of typesToFetch) {
        const url = `https://apis.data.go.kr/B551011/KorService1/locationBasedList1?serviceKey=${encodeURIComponent(
          effectiveKey.trim()
        )}&numOfRows=20&pageNo=1&MobileOS=ETC&MobileApp=WeatherRoad&_type=json&listYN=Y&arrange=E&mapX=${mapX}&mapY=${mapY}&radius=${radiusMeter}&contentTypeId=${cTypeId}`;

        const res = await fetch(url);
        if (res.ok) {
          const json = await res.json();
          const items = json.response?.body?.items?.item;
          if (items && Array.isArray(items)) {
            items.forEach((item: any) => {
              results.push({
                contentid: String(item.contentid),
                contenttypeid: String(item.contenttypeid) as ContentTypeId,
                title: item.title?.replace(/<[^>]*>?/gm, '') || '관광지 명소',
                addr1: item.addr1 || '',
                addr2: item.addr2 || '',
                firstimage: item.firstimage || item.firstimage2 || getFallbackImage(String(item.contenttypeid) as ContentTypeId, String(item.contentid)),
                firstimage2: item.firstimage2,
                mapx: parseFloat(item.mapx),
                mapy: parseFloat(item.mapy),
                dist: Math.round(parseFloat(item.dist) || 0),
                tel: item.tel || '',
                cat1: item.cat1,
                cat2: item.cat2,
                cat3: item.cat3,
                isIndoor: ['14', '38'].includes(String(item.contenttypeid)) || (String(item.contenttypeid) === '39' && !item.title?.includes('야외')),
                sourceType: 'api',
                tagList: [
                  cTypeId === '14' ? '실내문화' : cTypeId === '39' ? '카페맛집' : cTypeId === '38' ? '쇼핑몰' : '관광명소',
                  item.dist ? `${Math.round(parseFloat(item.dist))}m` : '',
                ].filter(Boolean),
              });
            });
          }
        }
      }

      if (results.length > 0) {
        const sorted = results.sort((a, b) => a.dist - b.dist);
        // 조회된 관광 정보 자동 축적(Auto-Accumulate)
        autoAccumulateSpots(sorted, '공공데이터 실시간 API 연동');
        return {
          source: 'api',
          spots: sorted,
        };
      }
    } catch (e: any) {
      console.warn('TourAPI 실시간 호출 실패, 정밀 큐레이션 데이터베이스로 대체합니다:', e);
      const curated = getCuratedTourSpotDataset(coords);
      autoAccumulateSpots(curated, '날씨길 정밀 큐레이션');
      return {
        source: 'curated',
        error: e.message || 'TourAPI 통신 에러',
        spots: curated,
      };
    }
  }

  // 기본 큐레이션 데이터셋 반환 및 자동 축적
  const curated = getCuratedTourSpotDataset(coords);
  autoAccumulateSpots(curated, '날씨길 정밀 큐레이션');
  return {
    source: 'curated',
    spots: curated,
  };
}

/**
 * 3. 한국관광공사 TourAPI 4.0 키워드 검색 (`searchKeyword1`)
 */
export async function searchTourByKeyword(
  keyword: string,
  centerCoords: Coordinates,
  serviceKey?: string
): Promise<{ spots: TourItem[]; source: 'api' | 'curated'; error?: string }> {
  const effectiveKey = serviceKey || getStoredApiKeys().tourApiKey;

  if (effectiveKey && effectiveKey.trim().length > 5) {
    try {
      const url = `https://apis.data.go.kr/B551011/KorService1/searchKeyword1?serviceKey=${encodeURIComponent(
        effectiveKey.trim()
      )}&numOfRows=25&pageNo=1&MobileOS=ETC&MobileApp=WeatherRoad&_type=json&listYN=Y&arrange=O&keyword=${encodeURIComponent(
        keyword.trim()
      )}`;

      const res = await fetch(url);
      if (res.ok) {
        const json = await res.json();
        const items = json.response?.body?.items?.item;
        if (items && Array.isArray(items)) {
          const results: TourItem[] = items.map((item: any) => {
            const mapX = parseFloat(item.mapx) || centerCoords.longitude;
            const mapY = parseFloat(item.mapy) || centerCoords.latitude;
            const dist = calculateHaversineDistance(centerCoords.latitude, centerCoords.longitude, mapY, mapX);

            return {
              contentid: String(item.contentid),
              contenttypeid: (String(item.contenttypeid) || '12') as ContentTypeId,
              title: item.title?.replace(/<[^>]*>?/gm, '') || keyword,
              addr1: item.addr1 || '',
              addr2: item.addr2 || '',
              firstimage: item.firstimage || item.firstimage2 || getFallbackImage((String(item.contenttypeid) || '12') as ContentTypeId, String(item.contentid)),
              firstimage2: item.firstimage2,
              mapx: mapX,
              mapy: mapY,
              dist,
              tel: item.tel || '',
              isIndoor: ['14', '38'].includes(String(item.contenttypeid)),
              sourceType: 'api',
              tagList: [keyword, dist ? `${(dist / 1000).toFixed(1)}km` : ''],
            };
          });

          // 검색된 정보도 아카이브에 축적
          autoAccumulateSpots(results, `키워드 "${keyword}" 검색 연동`);
          return { source: 'api', spots: results.sort((a, b) => a.dist - b.dist) };
        }
      }
    } catch (e: any) {
      console.warn('TourAPI 키워드 검색 실패:', e);
    }
  }

  // 로컬 큐레이션 데이터베이스 검색 Fallback
  const allCuratedSpots: TourItem[] = [];
  POPULAR_LOCATIONS.forEach((loc) => {
    loc.curatedSpots.forEach((spot) => {
      if (
        spot.title.includes(keyword) ||
        spot.addr1.includes(keyword) ||
        spot.tagList.some((t) => t.includes(keyword)) ||
        loc.keywords.some((k) => k.includes(keyword))
      ) {
        const itemLat = loc.latitude + spot.latOffset;
        const itemLng = loc.longitude + spot.lngOffset;
        const dist = calculateHaversineDistance(centerCoords.latitude, centerCoords.longitude, itemLat, itemLng);

        allCuratedSpots.push({
          contentid: spot.contentid,
          contenttypeid: spot.contenttypeid,
          title: spot.title,
          addr1: spot.addr1,
          firstimage: spot.image,
          mapx: itemLng,
          mapy: itemLat,
          dist,
          tel: spot.tel,
          isIndoor: spot.isIndoor,
          sourceType: 'curated',
          tagList: [...spot.tagList, `${(dist / 1000).toFixed(1)}km`],
        });
      }
    });
  });

  const unique = Array.from(new Map(allCuratedSpots.map((s) => [s.contentid, s])).values()).sort(
    (a, b) => a.dist - b.dist
  );

  autoAccumulateSpots(unique, `큐레이션 키워드 "${keyword}" 검색`);
  return { source: 'curated', spots: unique };
}

/**
 * 4. 한국관광공사 TourAPI 4.0 관광지 상세 정보 심층 조회 (`detailCommon1`, `detailIntro1`)
 */
export async function fetchTourDetail(
  contentId: string,
  contentTypeId: ContentTypeId = '12',
  serviceKey?: string
): Promise<Partial<TourItem>> {
  const effectiveKey = serviceKey || getStoredApiKeys().tourApiKey;

  if (effectiveKey && effectiveKey.trim().length > 5 && !contentId.startsWith('sel-') && !contentId.startsWith('cur-')) {
    try {
      // 4-1. 공통정보 (detailCommon1)
      const commonUrl = `https://apis.data.go.kr/B551011/KorService1/detailCommon1?serviceKey=${encodeURIComponent(
        effectiveKey.trim()
      )}&numOfRows=1&pageNo=1&MobileOS=ETC&MobileApp=WeatherRoad&_type=json&contentId=${contentId}&defaultYN=Y&firstImageYN=Y&areacodeYN=Y&catcodeYN=Y&addrinfoYN=Y&mapinfoYN=Y&overviewYN=Y`;

      const res = await fetch(commonUrl);
      if (res.ok) {
        const json = await res.json();
        const item = json.response?.body?.items?.item?.[0];
        if (item) {
          const overview = item.overview?.replace(/<[^>]*>?/gm, '').trim();
          const homepage = item.homepage?.replace(/<[^>]*>?/gm, '').trim();

          // 4-2. 소개정보 (detailIntro1)
          let useTime = '';
          let restDate = '';
          let parking = '';
          let fee = '';

          try {
            const introUrl = `https://apis.data.go.kr/B551011/KorService1/detailIntro1?serviceKey=${encodeURIComponent(
              effectiveKey.trim()
            )}&numOfRows=1&pageNo=1&MobileOS=ETC&MobileApp=WeatherRoad&_type=json&contentId=${contentId}&contentTypeId=${contentTypeId}`;
            const introRes = await fetch(introUrl);
            if (introRes.ok) {
              const introJson = await introRes.json();
              const introItem = introJson.response?.body?.items?.item?.[0];
              if (introItem) {
                useTime = introItem.usetime || introItem.usetimeculture || introItem.opentimefood || '';
                restDate = introItem.restdate || introItem.restdateculture || introItem.restdatefood || '';
                parking = introItem.parking || introItem.parkingculture || introItem.parkingfood || '';
                fee = introItem.usefee || introItem.infocenter || '';
              }
            }
          } catch (e) {
            console.warn('detailIntro1 조회 실패:', e);
          }

          return {
            overview: overview || '대한민국 대표 공공데이터 관광 명소입니다.',
            homepage,
            useTime: useTime.replace(/<[^>]*>?/gm, '').trim(),
            restDate: restDate.replace(/<[^>]*>?/gm, '').trim(),
            parking: parking.replace(/<[^>]*>?/gm, '').trim(),
            fee: fee.replace(/<[^>]*>?/gm, '').trim(),
            sourceType: 'api',
          };
        }
      }
    } catch (e) {
      console.warn('TourAPI 상세 조회 에러:', e);
    }
  }

  // 기본 큐레이션 메타데이터 반환
  return {
    overview: '날씨 변화에 맞춰 쾌적하게 방문할 수 있도록 추천된 엄선 관광지입니다. 실시간 기상 상태에 따라 최적의 동선과 편의시설을 제공합니다.',
    useTime: '10:00 ~ 19:00 (시즌 및 요일별 상이)',
    restDate: '연중무휴 또는 매주 월요일',
    parking: '전용 주차장 및 인근 공영주차장 이용 가능',
    sourceType: 'curated',
  };
}

/**
 * 5. 실시간 좌표 기반 정밀 시뮬레이션 관광지 데이터베이스
 */
export function getCuratedTourSpotDataset(center: Coordinates): TourItem[] {
  let nearestPreset = POPULAR_LOCATIONS[0];
  let minDistance = Infinity;

  for (const preset of POPULAR_LOCATIONS) {
    const dist = calculateHaversineDistance(
      center.latitude,
      center.longitude,
      preset.latitude,
      preset.longitude
    );
    if (dist < minDistance) {
      minDistance = dist;
      nearestPreset = preset;
    }
  }

  return nearestPreset.curatedSpots.map((item): TourItem => {
    const itemLat = center.latitude + item.latOffset;
    const itemLng = center.longitude + item.lngOffset;
    const distMeter = calculateHaversineDistance(
      center.latitude,
      center.longitude,
      itemLat,
      itemLng
    );

    return {
      contentid: item.contentid,
      contenttypeid: item.contenttypeid,
      title: item.title,
      addr1: item.addr1,
      firstimage: item.image,
      mapx: itemLng,
      mapy: itemLat,
      dist: distMeter,
      tel: item.tel,
      isIndoor: item.isIndoor,
      sourceType: 'curated',
      overview: `${item.title}은(는) ${nearestPreset.name} 중심의 대표적인 ${item.isIndoor ? '실내 문화/휴식' : '야외 관광'} 명소입니다.`,
      useTime: '10:00 ~ 19:00',
      restDate: '연중무휴',
      parking: '주차 가능',
      tagList: item.tagList,
    };
  }).sort((a, b) => a.dist - b.dist);
}

/**
 * Haversine 공식 거리 계산 함수 (미터 단위 반환)
 */
export function calculateHaversineDistance(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number
): number {
  const R = 6371e3; // metres
  const φ1 = (lat1 * Math.PI) / 180;
  const φ2 = (lat2 * Math.PI) / 180;
  const Δφ = ((lat2 - lat1) * Math.PI) / 180;
  const Δλ = ((lon2 - lon1) * Math.PI) / 180;

  const a =
    Math.sin(Δφ / 2) * Math.sin(Δφ / 2) +
    Math.cos(φ1) * Math.cos(φ2) * Math.sin(Δλ / 2) * Math.sin(Δλ / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));

  return Math.round(R * c);
}
