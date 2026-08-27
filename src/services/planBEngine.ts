/**
 * 플랜 B (실내 대체 코스) 알고리즘 엔진
 * planBEngine.ts
 *
 * 요구사항: 현재 위치 반경 5km 내의 [실내 문화시설 1곳 + 실내 카페/맛집 1곳]을
 * 최적 동선으로 매칭하여 '비 오는 날 안심 듀오 코스' 패키징 생성
 */

import { TourItem, PlanBCourse, Coordinates } from '../types/weatherTour';
import { calculateHaversineDistance } from './weatherTourService';

export interface PlanBOptions {
  userCoords: Coordinates;
  tourSpots: TourItem[];
  maxRadiusMeter?: number; // 기본 5000m (5km)
}

/**
 * 플랜 B 코스 생성 알고리즘
 * 1. 반경 5km 이내의 실내 문화시설(14) 및 실내 맛집/카페(39, 38) 필터링
 * 2. 내 위치에서의 접근성 + 두 장소 간의 상호 거리(동선 효율)를 평가하여 최적 페어링
 * 3. 소요 시간, 거리, 맞춤 우천 팁을 포함한 완성형 코스 객체 반환
 */
export function generatePlanBCourse(options: PlanBOptions): PlanBCourse | null {
  const { userCoords, tourSpots, maxRadiusMeter = 5000 } = options;

  // 1. 반경 5km 이내 실내 문화시설(14) 후보군
  const cultureCandidates = tourSpots.filter(
    (item) =>
      item.contenttypeid === '14' &&
      item.isIndoor !== false &&
      item.dist <= maxRadiusMeter
  );

  // 2. 반경 5km 이내 실내 음식점/카페(39) 또는 복합쇼핑몰(38) 후보군
  const foodCandidates = tourSpots.filter(
    (item) =>
      (item.contenttypeid === '39' || item.contenttypeid === '38') &&
      item.isIndoor !== false &&
      item.dist <= maxRadiusMeter
  );

  if (cultureCandidates.length === 0 || foodCandidates.length === 0) {
    return null;
  }

  // 3. 최적 코스 쌍(Pair) 탐색
  // 평가 기준: (사용자 -> 문화시설 거리) + (문화시설 -> 카페 거리 * 1.5) 최소화
  let bestPair: {
    culture: TourItem;
    food: TourItem;
    interDistance: number;
    score: number;
  } | null = null;

  for (const culture of cultureCandidates) {
    for (const food of foodCandidates) {
      // 두 장소 간 거리 계산 (Haversine)
      const interDistance = calculateHaversineDistance(
        culture.mapy,
        culture.mapx,
        food.mapy,
        food.mapx
      );

      // 문화시설과 음식점 간 거리가 2.5km 이내인 쾌적한 동선 우선
      if (interDistance <= 3000) {
        const score = culture.dist + interDistance * 1.5;
        if (!bestPair || score < bestPair.score) {
          bestPair = {
            culture,
            food,
            interDistance,
            score,
          };
        }
      }
    }
  }

  // 만약 3km 이내 쌍이 없으면 단순히 가장 가까운 각각의 항목 선택
  if (!bestPair) {
    const culture = cultureCandidates[0];
    const food = foodCandidates[0];
    const interDistance = calculateHaversineDistance(
      culture.mapy,
      culture.mapx,
      food.mapy,
      food.mapx
    );
    bestPair = {
      culture,
      food,
      interDistance,
      score: culture.dist + interDistance,
    };
  }

  const { culture, food, interDistance } = bestPair;
  const totalDistanceKm = Number(((culture.dist + interDistance) / 1000).toFixed(1));
  const walkingMinutes = Math.round(interDistance / 65); // 분당 65m 도보 기준

  return {
    id: `plan-b-${Date.now()}`,
    title: `[실내 듀오 코스] ${culture.title.split(' ')[0]} & 감성 쉼터`,
    description: `비바람을 피해 쾌적한 '${culture.title}'에서 예술/역사를 즐기고, 도보 ${walkingMinutes}분 거리의 '${food.title}'에서 따뜻한 차와 음식을 즐기는 안심 실내 코스입니다.`,
    totalDistanceKm,
    indoorCultureSpot: culture,
    indoorFoodSpot: food,
    estimatedDurationHours: 3.5,
    tips: [
      `1단계: 먼저 ${culture.title}(으)로 이동하여 비 걱정 없이 약 1.5~2시간 실내 관람을 즐기세요.`,
      `2단계: 관람 후 ${walkingMinutes > 15 ? '대중교통 또는 택시로 5분' : `도보 ${walkingMinutes}분`} 거리의 ${food.title}(으)로 이동합니다.`,
      `팁: 지하철 연결 통로나 인근 아케이드 구역을 이용하시면 비를 덜 맞고 쾌적하게 이동할 수 있습니다.`,
      `우산 보관함 및 실내 무료 와이파이 / 충전 편의시설이 완비되어 있습니다.`,
    ],
  };
}
