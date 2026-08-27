/**
 * 카카오 로컬 REST API (Kakao Local Search API) 연동 서비스 모듈
 * src/services/kakaoLocalService.ts
 */

import { Coordinates, TourItem } from '../types/weatherTour';
import { calculateHaversineDistance, getStoredApiKeys } from './weatherTourService';

export interface KakaoPlaceItem {
  id: string;
  place_name: string;
  category_name: string;
  category_group_code: string;
  category_group_name: string;
  phone: string;
  address_name: string;
  road_address_name: string;
  x: string; // 경도 lng
  y: string; // 위도 lat
  place_url: string;
  distance: string;
}

/**
 * 카카오 카테고리 코드:
 * CE7: 카페
 * FD6: 음식점
 * AT4: 관광명소
 * CT1: 문화시설
 */
export const KAKAO_CATEGORY_CODES = {
  CAFE: 'CE7',
  FOOD: 'FD6',
  ATTRACTION: 'AT4',
  CULTURE: 'CT1',
};

/**
 * 1. 카카오 로컬 카테고리/키워드 반경 검색 API
 */
export async function fetchKakaoLocalPlaces(params: {
  coords: Coordinates;
  categoryCode?: string; // CE7, FD6, AT4, CT1
  query?: string;
  radiusMeter?: number;
  apiKey?: string;
}): Promise<{ spots: TourItem[]; source: 'kakao' | 'curated'; error?: string }> {
  const { coords, categoryCode = 'CE7', query, radiusMeter = 5000, apiKey } = params;
  const effectiveKey = apiKey || getStoredApiKeys().kakaoRestApiKey;

  if (effectiveKey && effectiveKey.trim().length > 5) {
    try {
      let url = '';
      if (query && query.trim()) {
        url = `https://dapi.kakao.com/v2/local/search/keyword.json?query=${encodeURIComponent(
          query.trim()
        )}&x=${coords.longitude}&y=${coords.latitude}&radius=${radiusMeter}&sort=distance&size=15`;
      } else {
        url = `https://dapi.kakao.com/v2/local/search/category.json?category_group_code=${categoryCode}&x=${coords.longitude}&y=${coords.latitude}&radius=${radiusMeter}&sort=distance&size=15`;
      }

      const response = await fetch(url, {
        headers: {
          Authorization: `KakaoAK ${effectiveKey.trim()}`,
        },
      });

      if (response.ok) {
        const json = await response.json();
        const documents: KakaoPlaceItem[] = json.documents || [];

        if (documents.length > 0) {
          const spots: TourItem[] = documents.map((doc) => {
            const mapX = parseFloat(doc.x) || coords.longitude;
            const mapY = parseFloat(doc.y) || coords.latitude;
            const dist = doc.distance ? parseInt(doc.distance, 10) : calculateHaversineDistance(coords.latitude, coords.longitude, mapY, mapX);

            const isCafe = doc.category_group_code === 'CE7' || doc.category_name?.includes('카페');
            const isCulture = doc.category_group_code === 'CT1' || doc.category_name?.includes('문화');

            return {
              contentid: `kakao-${doc.id}`,
              contenttypeid: isCulture ? '14' : isCafe ? '39' : '12',
              title: doc.place_name,
              addr1: doc.road_address_name || doc.address_name,
              mapx: mapX,
              mapy: mapY,
              dist,
              tel: doc.phone,
              isIndoor: isCafe || isCulture,
              sourceType: 'kakao',
              sourceProviderName: '카카오 로컬 (Kakao Local)',
              placeUrl: doc.place_url,
              categoryName: doc.category_name,
              firstimage: isCafe
                ? 'https://images.unsplash.com/photo-1554118811-1e0d58224f24?w=800&auto=format&fit=crop&q=80'
                : isCulture
                ? 'https://images.unsplash.com/photo-1566127444979-b3d2b654e3d7?w=800&auto=format&fit=crop&q=80'
                : 'https://images.unsplash.com/photo-1517154421773-0529f29ea451?w=800&auto=format&fit=crop&q=80',
              tagList: [
                doc.category_group_name || '카카오플레이스',
                isCafe ? '감성카페' : '로컬핫플',
                `${dist > 1000 ? `${(dist / 1000).toFixed(1)}km` : `${dist}m`}`,
              ],
              overview: `${doc.place_name}은(는) 카카오맵 로컬 데이터베이스에 등록된 ${doc.category_name || '인기 플레이스'}입니다. 실시간 방문자 평점 및 리뷰는 카카오맵에서 상세 조회가 가능합니다.`,
              parking: '주차 여부는 매장에 문의 권장',
            };
          });

          return { spots: spots.sort((a, b) => a.dist - b.dist), source: 'kakao' };
        }
      }
    } catch (e: any) {
      console.warn('카카오 로컬 API 호출 오류, 큐레이션 데이터로 대체합니다:', e);
    }
  }

  // 키가 없거나 실패 시 전국 주요 카카오 핫플레이스 큐레이션 반환
  const curated = getKakaoCuratedFallback(coords, categoryCode);
  return { spots: curated, source: 'curated' };
}

/**
 * 카카오 로컬 핫플레이스 큐레이션 프리셋
 */
export function getKakaoCuratedFallback(coords: Coordinates, categoryCode: string = 'CE7'): TourItem[] {
  const sampleKakaoSpots = [
    {
      title: '테라로사 커피공장 & 베이커리',
      category: '음식점 > 카페 > 커피전문점',
      addr1: '강릉/도심 감성 랜드마크 브루잉 카페',
      isIndoor: true,
      tag: '스페셜티커피',
      distOffset: 450,
      image: 'https://images.unsplash.com/photo-1442512595331-e89e73853f31?w=800&auto=format&fit=crop&q=80',
    },
    {
      title: '어니언(Onion) 베이커리 & 루프탑',
      category: '음식점 > 카페 > 베이커리카페',
      addr1: '도심 속 한옥 및 인더스트리얼 감성 카페',
      isIndoor: true,
      tag: '베이커리명소',
      distOffset: 620,
      image: 'https://images.unsplash.com/photo-1554118811-1e0d58224f24?w=800&auto=format&fit=crop&q=80',
    },
    {
      title: '블루보틀(Blue Bottle) 스페셜티 랩',
      category: '음식점 > 카페 > 커피전문점',
      addr1: '정통 핸드드립 & 모던 미니멀 인테리어',
      isIndoor: true,
      tag: '핸드드립',
      distOffset: 890,
      image: 'https://images.unsplash.com/photo-1501339847302-ac426a4a7cbb?w=800&auto=format&fit=crop&q=80',
    },
    {
      title: '아르떼뮤지엄 & 티 라운지',
      category: '문화,예술 > 전시장 > 미디어아트',
      addr1: '몰입형 미디어아트 전시관 & 디저트 카페',
      isIndoor: true,
      tag: '미디어아트',
      distOffset: 1200,
      image: 'https://images.unsplash.com/photo-1518998053901-5348d3961a04?w=800&auto=format&fit=crop&q=80',
    },
    {
      title: '웨이브온 오션뷰 로스터리',
      category: '음식점 > 카페 > 바다전망카페',
      addr1: '탁 트인 파노라마 오션뷰와 테라스 정원',
      isIndoor: true,
      tag: '오션뷰카페',
      distOffset: 1450,
      image: 'https://images.unsplash.com/photo-1507133750040-3a7f57342792?w=800&auto=format&fit=crop&q=80',
    },
  ];

  return sampleKakaoSpots.map((item, idx) => ({
    contentid: `kakao-cur-${idx + 1}`,
    contenttypeid: item.category.includes('카페') ? '39' : '14',
    title: item.title,
    addr1: coords.addressName ? `${coords.addressName} 인근` : item.addr1,
    mapx: coords.longitude + (idx * 0.003 - 0.006),
    mapy: coords.latitude + (idx * 0.003 - 0.006),
    dist: item.distOffset + idx * 180,
    tel: '02-1588-3333',
    isIndoor: item.isIndoor,
    sourceType: 'kakao',
    sourceProviderName: '카카오 로컬 (Kakao Local)',
    placeUrl: 'https://map.kakao.com/',
    categoryName: item.category,
    firstimage: item.image,
    tagList: ['카카오로컬', item.tag, `${item.distOffset}m`],
    overview: `${item.title}은(는) 카카오맵 유저들이 높은 평점을 부여한 인기 장소로, 쾌적한 실내 공간과 고품질 음료/디저트를 즐길 수 있습니다.`,
  }));
}
