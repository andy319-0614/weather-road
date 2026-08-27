/**
 * 관광 정보 축적 & 나만의 여행 보관함 관리 서비스
 * tourismArchiveService.ts
 */

import { TourItem, PlanBCourse, UserArchiveSpot, ArchiveBackupData } from '../types/weatherTour';

const ARCHIVE_STORAGE_KEYS = {
  ACCUMULATED_SPOTS: 'WEATHER_ROAD_ACCUMULATED_SPOTS',
  FAVORITE_SPOTS: 'WEATHER_ROAD_FAVORITE_SPOTS',
  SAVED_COURSES: 'WEATHER_ROAD_SAVED_COURSES',
  USER_NOTES: 'WEATHER_ROAD_USER_NOTES', // Record<contentId, { rating: number; note: string; updatedAt: string }>
};

/**
 * 1. 로컬에 축적된 모든 관광지 가져오기
 */
export function getAccumulatedSpots(): UserArchiveSpot[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = localStorage.getItem(ARCHIVE_STORAGE_KEYS.ACCUMULATED_SPOTS);
    return raw ? JSON.parse(raw) : [];
  } catch (e) {
    console.error('Failed to load accumulated spots:', e);
    return [];
  }
}

/**
 * 2. 조회된 관광지들을 아카이브 데이터베이스에 자동 축적(Auto-Accumulate & Deduplicate)
 */
export function autoAccumulateSpots(spots: TourItem[], currentWeatherSummary?: string): number {
  if (typeof window === 'undefined' || !spots || spots.length === 0) return 0;
  
  try {
    const existing = getAccumulatedSpots();
    const existingMap = new Map<string, UserArchiveSpot>();
    
    // 기존 데이터 맵 구성
    existing.forEach((spot) => existingMap.set(spot.contentid, spot));

    let newCount = 0;
    const now = new Date().toISOString();

    spots.forEach((spot) => {
      if (!spot.contentid) return;

      const prev = existingMap.get(spot.contentid);
      
      // 날씨 적합도에 따른 컬렉션 태그 분류
      let collectionTag: UserArchiveSpot['collectionTag'] = 'general';
      if (spot.isIndoor || spot.contenttypeid === '14') {
        collectionTag = 'rain_indoor';
      } else if (spot.tagList?.some((t) => t.includes('야경') || t.includes('달빛') || t.includes('밤'))) {
        collectionTag = 'night_view';
      } else if (spot.contenttypeid === '39') {
        collectionTag = 'gourmet_cafe';
      } else if (!spot.isIndoor && ['12', '28'].includes(spot.contenttypeid)) {
        collectionTag = 'sunny_outdoor';
      }

      const merged: UserArchiveSpot = {
        ...prev,
        ...spot,
        accumulatedAt: prev?.accumulatedAt || now,
        savedWeatherCondition: currentWeatherSummary || prev?.savedWeatherCondition || '실시간 기상 매칭',
        collectionTag: spot.isIndoor ? 'rain_indoor' : collectionTag,
      };

      if (!prev) newCount++;
      existingMap.set(spot.contentid, merged);
    });

    const updatedList = Array.from(existingMap.values());
    // 최대 500개까지 최신순 보관
    const trimmed = updatedList.slice(-500);
    localStorage.setItem(ARCHIVE_STORAGE_KEYS.ACCUMULATED_SPOTS, JSON.stringify(trimmed));

    return newCount;
  } catch (e) {
    console.error('Failed to accumulate spots:', e);
    return 0;
  }
}

/**
 * 3. 찜한 장소(즐겨찾기) ID 목록 조회
 */
export function getFavoriteSpotIds(): Set<string> {
  if (typeof window === 'undefined') return new Set();
  try {
    const raw = localStorage.getItem(ARCHIVE_STORAGE_KEYS.FAVORITE_SPOTS);
    return new Set(raw ? JSON.parse(raw) : []);
  } catch (e) {
    return new Set();
  }
}

/**
 * 4. 찜하기 토글 (추가/삭제)
 */
export function toggleFavoriteSpot(spot: TourItem): boolean {
  if (typeof window === 'undefined') return false;
  try {
    const favorites = getFavoriteSpotIds();
    const isFav = favorites.has(spot.contentid);
    
    if (isFav) {
      favorites.delete(spot.contentid);
    } else {
      favorites.add(spot.contentid);
      // 찜할 때 자동으로 아카이브에도 등록
      autoAccumulateSpots([{ ...spot, isFavorite: true }]);
    }

    localStorage.setItem(
      ARCHIVE_STORAGE_KEYS.FAVORITE_SPOTS,
      JSON.stringify(Array.from(favorites))
    );

    return !isFav;
  } catch (e) {
    console.error('Toggle favorite failed:', e);
    return false;
  }
}

/**
 * 5. 사용자 메모 및 별점 저장/조회
 */
export interface UserNoteRecord {
  rating: number; // 1~5
  note: string;
  updatedAt: string;
}

export function getUserNotes(): Record<string, UserNoteRecord> {
  if (typeof window === 'undefined') return {};
  try {
    const raw = localStorage.getItem(ARCHIVE_STORAGE_KEYS.USER_NOTES);
    return raw ? JSON.parse(raw) : {};
  } catch (e) {
    return {};
  }
}

export function saveUserNote(contentId: string, rating: number, note: string) {
  if (typeof window === 'undefined') return;
  try {
    const notes = getUserNotes();
    notes[contentId] = {
      rating,
      note,
      updatedAt: new Date().toISOString(),
    };
    localStorage.setItem(ARCHIVE_STORAGE_KEYS.USER_NOTES, JSON.stringify(notes));

    // 아카이브 스팟에도 반영
    const accumulated = getAccumulatedSpots();
    const updated = accumulated.map((s) => {
      if (s.contentid === contentId) {
        return { ...s, userRating: rating, userNote: note };
      }
      return s;
    });
    localStorage.setItem(ARCHIVE_STORAGE_KEYS.ACCUMULATED_SPOTS, JSON.stringify(updated));
  } catch (e) {
    console.error('Save user note failed:', e);
  }
}

/**
 * 6. 저장된 플랜 B 추천 코스 관리
 */
export function getSavedCourses(): PlanBCourse[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = localStorage.getItem(ARCHIVE_STORAGE_KEYS.SAVED_COURSES);
    return raw ? JSON.parse(raw) : [];
  } catch (e) {
    return [];
  }
}

export function savePlanBCourse(course: PlanBCourse): boolean {
  if (typeof window === 'undefined') return false;
  try {
    const current = getSavedCourses();
    const exists = current.some((c) => c.id === course.id);
    let updated: PlanBCourse[];
    if (exists) {
      updated = current.filter((c) => c.id !== course.id);
    } else {
      updated = [course, ...current];
    }
    localStorage.setItem(ARCHIVE_STORAGE_KEYS.SAVED_COURSES, JSON.stringify(updated));
    return !exists;
  } catch (e) {
    console.error('Save course failed:', e);
    return false;
  }
}

/**
 * 7. 축적 데이터 전체 백업 JSON 생성 (내보내기)
 */
export function exportArchiveDataJSON(): string {
  const spots = getAccumulatedSpots();
  const courses = getSavedCourses();
  const favorites = getFavoriteSpotIds();
  const notes = getUserNotes();

  const enrichedSpots = spots.map((s) => ({
    ...s,
    isFavorite: favorites.has(s.contentid),
    userRating: notes[s.contentid]?.rating,
    userNote: notes[s.contentid]?.note,
  }));

  const backup: ArchiveBackupData = {
    version: '1.2.0',
    exportedAt: new Date().toISOString(),
    totalCount: enrichedSpots.length,
    spots: enrichedSpots,
    savedCourses: courses,
  };

  return JSON.stringify(backup, null, 2);
}

/**
 * 8. 백업 JSON 파일로부터 데이터 복원/가져오기 (가져오기)
 */
export function importArchiveDataJSON(jsonStr: string): { success: boolean; importedCount: number; message: string } {
  try {
    const parsed = JSON.parse(jsonStr) as ArchiveBackupData;
    if (!parsed || !Array.isArray(parsed.spots)) {
      return { success: false, importedCount: 0, message: '유효한 날씨길 관광 데이터 파일 형식이 아닙니다.' };
    }

    const currentSpots = getAccumulatedSpots();
    const spotMap = new Map<string, UserArchiveSpot>();
    currentSpots.forEach((s) => spotMap.set(s.contentid, s));

    const favorites = getFavoriteSpotIds();
    const notes = getUserNotes();

    let count = 0;
    parsed.spots.forEach((spot) => {
      if (spot.contentid) {
        spotMap.set(spot.contentid, spot);
        if (spot.isFavorite) favorites.add(spot.contentid);
        if (spot.userNote || spot.userRating) {
          notes[spot.contentid] = {
            rating: spot.userRating || 5,
            note: spot.userNote || '',
            updatedAt: new Date().toISOString(),
          };
        }
        count++;
      }
    });

    localStorage.setItem(ARCHIVE_STORAGE_KEYS.ACCUMULATED_SPOTS, JSON.stringify(Array.from(spotMap.values())));
    localStorage.setItem(ARCHIVE_STORAGE_KEYS.FAVORITE_SPOTS, JSON.stringify(Array.from(favorites)));
    localStorage.setItem(ARCHIVE_STORAGE_KEYS.USER_NOTES, JSON.stringify(notes));

    if (parsed.savedCourses && Array.isArray(parsed.savedCourses)) {
      const currentCourses = getSavedCourses();
      const courseMap = new Map<string, PlanBCourse>();
      currentCourses.forEach((c) => courseMap.set(c.id, c));
      parsed.savedCourses.forEach((c) => courseMap.set(c.id, c));
      localStorage.setItem(ARCHIVE_STORAGE_KEYS.SAVED_COURSES, JSON.stringify(Array.from(courseMap.values())));
    }

    return {
      success: true,
      importedCount: count,
      message: `${count}개의 관광지 정보와 코스가 성공적으로 복원 및 축적되었습니다.`,
    };
  } catch (e: any) {
    return { success: false, importedCount: 0, message: `데이터 복원 실패: ${e.message}` };
  }
}
