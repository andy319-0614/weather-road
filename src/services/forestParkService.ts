/**
 * 산림청 (Korea Forest Service) & 국립공원공단 (KNPS) 공공데이터 연동 서비스
 * src/services/forestParkService.ts
 */

import { Coordinates, TourItem, WeatherCondition } from '../types/weatherTour';
import { calculateHaversineDistance } from './weatherTourService';

export const FOREST_API_KEY_STORAGE = 'WEATHER_ROAD_FOREST_API_KEY';

export function getStoredForestApiKey(): string {
  if (typeof window === 'undefined') return '';
  return localStorage.getItem(FOREST_API_KEY_STORAGE) || '';
}

export function saveStoredForestApiKey(key: string) {
  if (typeof window !== 'undefined') {
    localStorage.setItem(FOREST_API_KEY_STORAGE, key.trim());
  }
}

/**
 * 1. 산림청 자연휴양림 / 국립공원공단 탐방로 정보 OpenAPI 조회
 */
export async function fetchForestAndParkSpots(params: {
  coords: Coordinates;
  serviceKey?: string;
  weather?: WeatherCondition;
}): Promise<{ spots: TourItem[]; source: 'forest' | 'curated'; error?: string }> {
  const { coords, serviceKey, weather } = params;
  const effectiveKey = serviceKey || getStoredForestApiKey();

  if (effectiveKey && effectiveKey.trim().length > 5) {
    try {
      // 산림청 국립자연휴양림 / 숲길 정보 공공데이터 OpenAPI
      const url = `https://apis.data.go.kr/1400000/forestRecreaService/getRecreationList?serviceKey=${encodeURIComponent(
        effectiveKey.trim()
      )}&numOfRows=15&pageNo=1&_type=json`;

      const response = await fetch(url);
      if (response.ok) {
        const json = await response.json();
        const items = json.response?.body?.items?.item;

        if (items && Array.isArray(items)) {
          const isRaining = weather ? weather.pty > 0 : false;
          const safetyNotice = isRaining
            ? '⚠️ 강우 감지: 탐방로 결빙 및 미끄럼 위험, 기상특보 시 입산 통제 여부를 확인하세요.'
            : '🌲 쾌적한 숲길: 맑은 날 피톤치드 산림욕에 최적화된 자연 탐방 코스입니다.';

          const spots: TourItem[] = items.map((item: any, idx: number) => {
            const mapX = parseFloat(item.lng || item.mapx) || coords.longitude + (idx * 0.004 - 0.008);
            const mapY = parseFloat(item.lat || item.mapy) || coords.latitude + (idx * 0.004 - 0.008);
            const dist = calculateHaversineDistance(coords.latitude, coords.longitude, mapY, mapX);

            return {
              contentid: `forest-${item.recreaId || idx + 1}`,
              contenttypeid: '12',
              title: item.recreaNm || item.mountainNm || '국립 자연휴양림 / 국립공원',
              addr1: item.addr || coords.addressName || '산림청 지정 자연휴양림',
              mapx: mapX,
              mapy: mapY,
              dist,
              tel: item.tel || '1588-3250',
              isIndoor: false,
              sourceType: 'forest',
              sourceProviderName: '산림청·국립공원 (KNPS)',
              forestType: '자연휴양림',
              trailDifficulty: '보통',
              trailLengthKm: 3.5,
              trailDurationMin: 90,
              weatherSafetyNotice: safetyNotice,
              firstimage:
                item.image ||
                'https://images.unsplash.com/photo-1548115184-bc6544d06a58?w=800&auto=format&fit=crop&q=80',
              tagList: ['산림청', '피톤치드', isRaining ? '우천주의' : '힐링숲길', `${(dist / 1000).toFixed(1)}km`],
              overview: `${item.recreaNm || '자연휴양림'}은(는) 산림청 및 국립공원공단에서 보전하는 청정 생태 힐링 숲입니다. 맑은 날 숲 산책과 피톤치드 산림욕을 경험할 수 있습니다.`,
              useTime: '09:00 ~ 18:00 (일몰 시 하산 완료 권장)',
              restDate: '매주 화요일 정기 휴원',
              parking: '휴양림 내 탐방객 주차장 완비',
            };
          });

          return { spots: spots.sort((a, b) => a.dist - b.dist), source: 'forest' };
        }
      }
    } catch (e: any) {
      console.warn('산림청 API 실시간 호출 실패, 큐레이션 데이터로 대체합니다:', e);
    }
  }

  // 기본 전국 주요 국립공원 & 치유의 숲 큐레이션 데이터셋 반환
  const curated = getCuratedForestSpots(coords, weather);
  return { spots: curated, source: 'curated' };
}

/**
 * 전국 주요 대표 국립공원 탐방로 & 자연휴양림 큐레이션 프리셋 (산림청/국립공원 표준)
 */
export function getCuratedForestSpots(coords: Coordinates, weather?: WeatherCondition): TourItem[] {
  const isRaining = weather ? weather.pty > 0 : false;
  const isHot = weather ? weather.t1h >= 32 : false;

  const sampleForest = [
    {
      title: '북한산국립공원 우이령 무장애 숲길',
      type: '국립공원' as const,
      difficulty: '쉬움' as const,
      length: 2.8,
      duration: 60,
      addr1: '수도권 대표 명산, 피톤치드 흙길과 무장애 데크 산책로',
      image: 'https://images.unsplash.com/photo-1548115184-bc6544d06a58?w=800&auto=format&fit=crop&q=80',
      distOffset: 1500,
      tags: ['국립공원', '무장애숲길', '가벼운산책'],
    },
    {
      title: '국립유명산자연휴양림 & 자생식물원',
      type: '자연휴양림' as const,
      difficulty: '보통' as const,
      length: 4.2,
      duration: 110,
      addr1: '원시림 계곡과 피톤치드 가득한 잣나무 숲길',
      image: 'https://images.unsplash.com/photo-1448375240586-882707db888b?w=800&auto=format&fit=crop&q=80',
      distOffset: 2300,
      tags: ['자연휴양림', '잣나무숲', '계곡산책'],
    },
    {
      title: '국립수목원 (광릉숲 유네스코 생물권보전지역)',
      type: '국가수목원' as const,
      difficulty: '쉬움' as const,
      length: 3.5,
      duration: 90,
      addr1: '500년 보전된 태고의 숲과 희귀 식물 생태 온실',
      image: 'https://images.unsplash.com/photo-1513836279014-a89f7a76ae86?w=800&auto=format&fit=crop&q=80',
      distOffset: 2900,
      tags: ['유네스코광릉숲', '국가수목원', '힐링산책'],
    },
    {
      title: '치악산국립공원 구룡사 전나무숲길',
      type: '국립공원' as const,
      difficulty: '쉬움' as const,
      length: 2.2,
      duration: 50,
      addr1: '사계절 푸른 천년 전나무 숲길과 맑은 계곡 탐방로',
      image: 'https://images.unsplash.com/photo-1511497584788-87676104235f?w=800&auto=format&fit=crop&q=80',
      distOffset: 3400,
      tags: ['전나무숲길', '치악산', '템플로드'],
    },
    {
      title: '국립산음자연휴양림 치유의 숲',
      type: '치유의숲' as const,
      difficulty: '보통' as const,
      length: 3.8,
      duration: 90,
      addr1: '산림청 1호 치유의 숲, 계곡을 품은 산림욕장',
      image: 'https://images.unsplash.com/photo-1473448912268-2022ce9509d8?w=800&auto=format&fit=crop&q=80',
      distOffset: 3900,
      tags: ['치유의숲', '산림욕장', '명상데크'],
    },
  ];

  return sampleForest.map((item, idx) => {
    const safetyNotice = isRaining
      ? '⚠️ [기상 주의] 비 내림 상태입니다. 암반 및 흙길 미끄럼에 주의하시고, 집중호우 시에는 안전한 실내 대체지를 이용하세요.'
      : isHot
      ? '☀️ [폭염 팁] 그늘이 울창한 숲길 코스이나, 충분한 수분 섭취와 모자를 지참하세요.'
      : '🌿 [산림 추천] 쾌적한 맑은 날씨로 피톤치드 호흡 및 트레킹을 즐기기에 매우 적합합니다.';

    return {
      contentid: `forest-cur-${idx + 1}`,
      contenttypeid: '12',
      title: item.title,
      addr1: coords.addressName ? `${coords.addressName} 인근` : item.addr1,
      mapx: coords.longitude + (idx * 0.003 - 0.005),
      mapy: coords.latitude + (idx * 0.003 - 0.005),
      dist: item.distOffset + idx * 250,
      tel: '1588-3250',
      isIndoor: false,
      sourceType: 'forest',
      sourceProviderName: '산림청·국립공원 (KNPS)',
      forestType: item.type,
      trailDifficulty: item.difficulty,
      trailLengthKm: item.length,
      trailDurationMin: item.duration,
      weatherSafetyNotice: safetyNotice,
      firstimage: item.image,
      tagList: ['산림청·국립공원', item.tags[0], item.tags[1], `${(item.distOffset / 1000).toFixed(1)}km`],
      overview: `${item.title}은(는) 산림청 및 국립공원공단에서 인증하는 대표 청정 자연명소입니다. 탐방로 난이도는 '${item.difficulty}'이며, 코스 길이는 ${item.length}km (약 ${item.duration}분 소요)입니다.`,
      useTime: '09:00 ~ 18:00 (계절별 입산 통제시간 상이)',
      restDate: '연중무휴 (기상특보 시 임시통제 가능)',
      parking: '국립공원/휴양림 공영주차장 완비',
      fee: '자연휴양림 입장료 1,000원 / 국립공원 무료',
    };
  });
}
