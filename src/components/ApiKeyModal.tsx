import React, { useState, useEffect } from 'react';
import {
  Key,
  CheckCircle2,
  AlertTriangle,
  ExternalLink,
  RefreshCw,
  X,
  Database,
  CloudRain,
  MapPin,
  Sparkles,
  Layers,
  HelpCircle,
  Landmark,
  TreePine,
  ShieldCheck,
} from 'lucide-react';
import {
  getStoredApiKeys,
  saveStoredApiKeys,
} from '../services/weatherTourService';
import {
  getStoredCultureApiKey,
  saveStoredCultureApiKey,
} from '../services/cultureDataService';
import {
  getStoredForestApiKey,
  saveStoredForestApiKey,
} from '../services/forestParkService';
import { Coordinates } from '../types/weatherTour';
import { getAccumulatedSpots } from '../services/tourismArchiveService';
import {
  testAllHybridApiConnections,
  HybridApiDiagnosticResult,
} from '../services/hybridTourismService';

interface ApiKeyModalProps {
  isOpen: boolean;
  onClose: () => void;
  onKeysUpdated: () => void;
  currentCoords: Coordinates;
}

export default function ApiKeyModal({
  isOpen,
  onClose,
  onKeysUpdated,
  currentCoords,
}: ApiKeyModalProps) {
  const [tourApiKey, setTourApiKey] = useState('');
  const [kmaApiKey, setKmaApiKey] = useState('');
  const [kakaoRestApiKey, setKakaoRestApiKey] = useState('');
  const [cultureApiKey, setCultureApiKey] = useState('');
  const [forestApiKey, setForestApiKey] = useState('');

  const [isTesting, setIsTesting] = useState(false);
  const [accumulatedCount, setAccumulatedCount] = useState(0);
  const [diagnosticResult, setDiagnosticResult] = useState<HybridApiDiagnosticResult | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen) {
      const stored = getStoredApiKeys();
      setTourApiKey(stored.tourApiKey);
      setKmaApiKey(stored.kmaApiKey);
      setKakaoRestApiKey(stored.kakaoRestApiKey || '');
      setCultureApiKey(getStoredCultureApiKey());
      setForestApiKey(getStoredForestApiKey());
      setDiagnosticResult(null);
      setStatusMessage(null);
      setAccumulatedCount(getAccumulatedSpots().length);
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const handleSave = () => {
    saveStoredApiKeys(tourApiKey, kmaApiKey, kakaoRestApiKey);
    saveStoredCultureApiKey(cultureApiKey);
    saveStoredForestApiKey(forestApiKey);
    onKeysUpdated();
    onClose();
  };

  const handleClear = () => {
    setTourApiKey('');
    setKmaApiKey('');
    setKakaoRestApiKey('');
    setCultureApiKey('');
    setForestApiKey('');
    saveStoredApiKeys('', '', '');
    saveStoredCultureApiKey('');
    saveStoredForestApiKey('');
    setDiagnosticResult(null);
    setStatusMessage('모든 API 키가 초기화되어 전원 정밀 큐레이션 하이브리드 모드로 전환되었습니다.');
    onKeysUpdated();
  };

  const handleTestConnection = async () => {
    setIsTesting(true);
    setStatusMessage(null);

    try {
      const results = await testAllHybridApiConnections(
        {
          tourApiKey,
          kmaApiKey,
          kakaoRestApiKey,
          cultureApiKey,
          forestApiKey,
        },
        currentCoords
      );
      setDiagnosticResult(results);

      const anySuccess =
        results.tourapi.ok ||
        results.kma.ok ||
        results.kakao.ok ||
        results.culture.ok ||
        results.forest.ok;

      setStatusMessage(
        anySuccess
          ? '일부 또는 전체 API 실시간 통신 검증이 완료되었습니다!'
          : '입력된 키의 통신 상태를 확인했습니다. (미입력 항목은 고화질 큐레이션 데이터로 안전하게 작동합니다)'
      );
    } catch (e: any) {
      setStatusMessage(`연동 테스트 중 오류 발생: ${e.message}`);
    } finally {
      setIsTesting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/75 backdrop-blur-md animate-in fade-in duration-200">
      <div
        id="api-key-modal"
        className="relative w-full max-w-2xl bg-slate-900 rounded-3xl shadow-2xl border border-slate-700 overflow-hidden flex flex-col max-h-[92vh] text-slate-100"
      >
        {/* 헤더 */}
        <div className="flex items-center justify-between px-6 py-5 border-b border-slate-800 bg-slate-950/80">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-2xl bg-gradient-to-tr from-sky-500 via-indigo-500 to-amber-400 text-slate-950 flex items-center justify-center font-black shadow-lg shadow-sky-500/20">
              <Key className="w-6 h-6 text-slate-950" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="font-black text-white text-lg">하이브리드 공공데이터 & API 연동 허브</h3>
                <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
                  5대 소스 통합
                </span>
              </div>
              <p className="text-xs text-slate-400">
                한국관광공사 · 카카오 로컬 · 문화데이터광장(문체부) · 산림청/국립공원 · 기상청 실시간 연동
              </p>
            </div>
          </div>
          <button
            id="close-api-key-modal"
            onClick={onClose}
            className="p-2.5 rounded-xl text-slate-400 hover:text-white hover:bg-slate-800 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* 본문 스크롤 */}
        <div className="p-6 overflow-y-auto space-y-5">
          {/* 축적 상태 요약 배너 */}
          <div className="p-4 rounded-2xl bg-gradient-to-r from-indigo-950/80 via-slate-900 to-sky-950/80 border border-indigo-500/30 flex items-start gap-3.5 shadow-md">
            <Sparkles className="w-5 h-5 text-sky-400 shrink-0 mt-0.5" />
            <div className="text-xs text-slate-200 leading-relaxed space-y-1">
              <div className="flex items-center justify-between">
                <span className="font-bold text-sm text-white flex items-center gap-1.5">
                  <span>다중 소스 지능형 하이브리드 어그리게이터 작동 중</span>
                </span>
                <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-sky-500 text-slate-950">
                  총 {accumulatedCount}개 누적 축적
                </span>
              </div>
              <p className="text-slate-300">
                키를 등록하면 5개 공공데이터 및 플랫폼의 데이터를 실시간 수집하며, 키가 없어도 전국 17개 시도의 정밀 프리셋 데이터베이스로 즉시 완벽하게 작동합니다.
              </p>
            </div>
          </div>

          {/* 1. TourAPI 4.0 키 입력 */}
          <div className="space-y-1.5 p-3.5 rounded-2xl bg-slate-950/60 border border-slate-800">
            <div className="flex items-center justify-between">
              <label className="text-xs sm:text-sm font-bold text-slate-200 flex items-center gap-1.5">
                <Database className="w-4 h-4 text-indigo-400" />
                1. 한국관광공사 TourAPI 4.0 인증키
              </label>
              <a
                href="https://www.data.go.kr/data/15101578/openapi.do"
                target="_blank"
                rel="noreferrer"
                className="text-xs text-sky-400 hover:text-sky-300 flex items-center gap-1 font-semibold"
              >
                공공데이터포털 무료 발급 <ExternalLink className="w-3 h-3" />
              </a>
            </div>
            <input
              id="input-tour-api-key"
              type="password"
              placeholder="예: 한국관광공사_국문 관광정보 일반 인증키 (Encoding/Decoding)"
              value={tourApiKey}
              onChange={(e) => setTourApiKey(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-700 bg-slate-900 focus:border-sky-500 focus:ring-1 focus:ring-sky-500 text-xs sm:text-sm text-white font-mono outline-none"
            />
            <p className="text-[11px] text-slate-400">
              전국 관광지·문화시설·레포츠·쇼핑·음식점 위치기반(`locationBasedList1`) 및 키워드 연동
            </p>
          </div>

          {/* 2. 카카오 로컬 REST API 키 입력 */}
          <div className="space-y-1.5 p-3.5 rounded-2xl bg-slate-950/60 border border-slate-800">
            <div className="flex items-center justify-between">
              <label className="text-xs sm:text-sm font-bold text-slate-200 flex items-center gap-1.5">
                <MapPin className="w-4 h-4 text-amber-400" />
                2. 카카오 로컬 REST API 키 (Kakao Local)
              </label>
              <a
                href="https://developers.kakao.com/"
                target="_blank"
                rel="noreferrer"
                className="text-xs text-amber-400 hover:text-amber-300 flex items-center gap-1 font-semibold"
              >
                Kakao Developers 무료 발급 <ExternalLink className="w-3 h-3" />
              </a>
            </div>
            <input
              id="input-kakao-api-key"
              type="password"
              placeholder="예: Kakao Developers REST API 키 (32자리 영문/숫자)"
              value={kakaoRestApiKey}
              onChange={(e) => setKakaoRestApiKey(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-700 bg-slate-900 focus:border-amber-500 focus:ring-1 focus:ring-amber-500 text-xs sm:text-sm text-white font-mono outline-none"
            />
            <p className="text-[11px] text-slate-400">
              실시간 감성 카페(`CE7`), 맛집(`FD6`), 카카오맵 평점/리뷰 링크 및 반경 검색 연동
            </p>
          </div>

          {/* 3. 문화데이터광장 API 키 입력 */}
          <div className="space-y-1.5 p-3.5 rounded-2xl bg-slate-950/60 border border-slate-800">
            <div className="flex items-center justify-between">
              <label className="text-xs sm:text-sm font-bold text-slate-200 flex items-center gap-1.5">
                <Landmark className="w-4 h-4 text-purple-400" />
                3. 문화데이터광장 (문체부 KCISA) 인증키
              </label>
              <a
                href="https://www.culture.go.kr/data/openapi/openapiList.do"
                target="_blank"
                rel="noreferrer"
                className="text-xs text-purple-400 hover:text-purple-300 flex items-center gap-1 font-semibold"
              >
                문화데이터광장 무료 발급 <ExternalLink className="w-3 h-3" />
              </a>
            </div>
            <input
              id="input-culture-api-key"
              type="password"
              placeholder="예: 문화데이터광장 / 문화포털 공공데이터 인증키"
              value={cultureApiKey}
              onChange={(e) => setCultureApiKey(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-700 bg-slate-900 focus:border-purple-500 focus:ring-1 focus:ring-purple-500 text-xs sm:text-sm text-white font-mono outline-none"
            />
            <p className="text-[11px] text-slate-400">
              전국 국공립 미술관·박물관·전시관·공연장 데이터 (우천 시 완벽한 실내 플랜 B 코스 연계)
            </p>
          </div>

          {/* 4. 산림청 / 국립공원공단 API 키 입력 */}
          <div className="space-y-1.5 p-3.5 rounded-2xl bg-slate-950/60 border border-slate-800">
            <div className="flex items-center justify-between">
              <label className="text-xs sm:text-sm font-bold text-slate-200 flex items-center gap-1.5">
                <TreePine className="w-4 h-4 text-emerald-400" />
                4. 산림청 & 국립공원공단 (KNPS) 인증키
              </label>
              <a
                href="https://www.data.go.kr/data/15057630/openapi.do"
                target="_blank"
                rel="noreferrer"
                className="text-xs text-emerald-400 hover:text-emerald-300 flex items-center gap-1 font-semibold"
              >
                국립공원/산림청 공공데이터 <ExternalLink className="w-3 h-3" />
              </a>
            </div>
            <input
              id="input-forest-api-key"
              type="password"
              placeholder="예: 산림청 자연휴양림 / 국립공원공단 탐방로 인증키"
              value={forestApiKey}
              onChange={(e) => setForestApiKey(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-700 bg-slate-900 focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500 text-xs sm:text-sm text-white font-mono outline-none"
            />
            <p className="text-[11px] text-slate-400">
              국립공원 탐방로 난이도·거리 및 자연휴양림 피톤치드 코스 (기상 특보 안전 안내 연동)
            </p>
          </div>

          {/* 5. 기상청 API 키 입력 */}
          <div className="space-y-1.5 p-3.5 rounded-2xl bg-slate-950/60 border border-slate-800">
            <div className="flex items-center justify-between">
              <label className="text-xs sm:text-sm font-bold text-slate-200 flex items-center gap-1.5">
                <CloudRain className="w-4 h-4 text-sky-400" />
                5. 기상청 초단기실황 / 단기예보 인증키
              </label>
              <a
                href="https://www.data.go.kr/data/1360000/openapi.do"
                target="_blank"
                rel="noreferrer"
                className="text-xs text-sky-400 hover:text-sky-300 flex items-center gap-1 font-semibold"
              >
                기상청 서비스 신청 <ExternalLink className="w-3 h-3" />
              </a>
            </div>
            <input
              id="input-kma-api-key"
              type="password"
              placeholder="예: 기상청 단기예보 서비스 일반 인증키"
              value={kmaApiKey}
              onChange={(e) => setKmaApiKey(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-700 bg-slate-900 focus:border-sky-500 focus:ring-1 focus:ring-sky-500 text-xs sm:text-sm text-white font-mono outline-none"
            />
            <p className="text-[11px] text-slate-400">
              기상청_단기예보 ((구)_동네예보) 조회서비스 (`getUltraSrtNcst`)
            </p>
          </div>

          {/* 5대 API 동시 진단 결과 카드 */}
          {diagnosticResult && (
            <div className="p-4 rounded-2xl bg-slate-950 border border-slate-800 space-y-3">
              <div className="flex items-center gap-2 text-sm font-bold text-white">
                <ShieldCheck className="w-4 h-4 text-sky-400" />
                <span>5대 하이브리드 소스 실시간 통신 진단 리포트</span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                {/* TourAPI */}
                <div className="p-2.5 rounded-xl bg-slate-900 border border-slate-800 flex items-center justify-between">
                  <span className="font-semibold text-indigo-300 flex items-center gap-1">
                    <Database className="w-3.5 h-3.5" /> TourAPI 4.0:
                  </span>
                  <span className={diagnosticResult.tourapi.ok ? 'text-emerald-400 font-bold' : 'text-slate-400'}>
                    {diagnosticResult.tourapi.status}
                  </span>
                </div>
                {/* Kakao */}
                <div className="p-2.5 rounded-xl bg-slate-900 border border-slate-800 flex items-center justify-between">
                  <span className="font-semibold text-amber-300 flex items-center gap-1">
                    <MapPin className="w-3.5 h-3.5" /> 카카오 로컬:
                  </span>
                  <span className={diagnosticResult.kakao.ok ? 'text-emerald-400 font-bold' : 'text-slate-400'}>
                    {diagnosticResult.kakao.status}
                  </span>
                </div>
                {/* Culture */}
                <div className="p-2.5 rounded-xl bg-slate-900 border border-slate-800 flex items-center justify-between">
                  <span className="font-semibold text-purple-300 flex items-center gap-1">
                    <Landmark className="w-3.5 h-3.5" /> 문화데이터광장:
                  </span>
                  <span className={diagnosticResult.culture.ok ? 'text-emerald-400 font-bold' : 'text-slate-400'}>
                    {diagnosticResult.culture.status}
                  </span>
                </div>
                {/* Forest */}
                <div className="p-2.5 rounded-xl bg-slate-900 border border-slate-800 flex items-center justify-between">
                  <span className="font-semibold text-emerald-300 flex items-center gap-1">
                    <TreePine className="w-3.5 h-3.5" /> 산림청/국립공원:
                  </span>
                  <span className={diagnosticResult.forest.ok ? 'text-emerald-400 font-bold' : 'text-slate-400'}>
                    {diagnosticResult.forest.status}
                  </span>
                </div>
                {/* KMA */}
                <div className="p-2.5 rounded-xl bg-slate-900 border border-slate-800 flex items-center justify-between sm:col-span-2">
                  <span className="font-semibold text-sky-300 flex items-center gap-1">
                    <CloudRain className="w-3.5 h-3.5" /> 기상청 초단기실황:
                  </span>
                  <span className={diagnosticResult.kma.ok ? 'text-emerald-400 font-bold' : 'text-slate-400'}>
                    {diagnosticResult.kma.status}
                  </span>
                </div>
              </div>
            </div>
          )}

          {/* 알림 메시지 */}
          {statusMessage && (
            <div className="p-3.5 rounded-xl bg-sky-950/60 border border-sky-500/30 text-xs text-sky-200 flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-sky-400 shrink-0" />
              <span>{statusMessage}</span>
            </div>
          )}
        </div>

        {/* 푸터 */}
        <div className="px-6 py-4 bg-slate-950 border-t border-slate-800 flex flex-wrap items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2">
            <button
              id="btn-test-api-keys"
              type="button"
              disabled={isTesting}
              onClick={handleTestConnection}
              className="px-4 py-2.5 rounded-2xl text-xs font-bold bg-slate-800 border border-slate-700 text-white hover:bg-slate-700 transition flex items-center gap-1.5 disabled:opacity-50"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isTesting ? 'animate-spin text-sky-400' : ''}`} />
              {isTesting ? '5대 API 병렬 검증 중...' : '5대 API 일괄 진단 테스트'}
            </button>
            {(tourApiKey || kmaApiKey || kakaoRestApiKey || cultureApiKey || forestApiKey) && (
              <button
                id="btn-clear-api-keys"
                type="button"
                onClick={handleClear}
                className="px-3.5 py-2.5 rounded-2xl text-xs font-semibold text-rose-400 hover:bg-rose-950/40 transition"
              >
                전체 초기화
              </button>
            )}
          </div>
          <div className="flex items-center gap-2 ml-auto">
            <button
              id="btn-cancel-api-key"
              type="button"
              onClick={onClose}
              className="px-4 py-2.5 rounded-2xl text-xs font-semibold text-slate-400 hover:text-white transition"
            >
              닫기
            </button>
            <button
              id="btn-save-api-key"
              type="button"
              onClick={handleSave}
              className="px-5 py-2.5 rounded-2xl text-xs font-black text-slate-950 bg-sky-400 hover:bg-sky-300 shadow-md shadow-sky-400/20 transition"
            >
              하이브리드 설정 저장 및 적용
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
