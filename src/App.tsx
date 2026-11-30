import { useEffect, useMemo, useRef, useState } from 'react';
import { BottomNav, Header, type Tab } from './components/Layout';
import { SettingsSheet } from './components/Settings';
import { Bell, Settings as SettingsIcon } from 'lucide-react';
import { SELL_SETTINGS, WEIGHT_KG } from './data/config';
import { DESTINATIONS } from './data/destinations';
import { calcSell, decide } from './lib/decision';
import { applyAppraisal } from './lib/appraise';
import { ensureBrand } from './lib/brandDb';
import { getCurrentPosition, reverseGeocode, type LatLng } from './lib/geo';
import { makeThumb } from './lib/image';
import { loadHistory, loadSettings, saveHistory, saveSettings } from './lib/storage';
import {
  GeminiError,
  aiMode,
  analyzeClothing,
  autoDatabaseAnalyze,
  fetchServerStatus,
  recomputeDatabaseResult,
  type AiMode,
} from './services/analysis';
import { ruleAnalyze, type ManualInput as ManualInputData } from './services/analysis/ruleProvider';
import { ManualInput } from './screens/ManualInput';
import { Analyzing } from './screens/Analyzing';
import { Capture } from './screens/Capture';
import { Detail } from './screens/Detail';
import { Done } from './screens/Done';
import { Explore, type ExploreTab, type GeoState } from './screens/Explore';
import { Guides, type GuidesTab } from './screens/Guides';
import { Home } from './screens/Home';
import { MyPage } from './screens/MyPage';
import { ReasonSelect } from './screens/ReasonSelect';
import { Result } from './screens/Result';
import { Schedule } from './screens/Schedule';
import type { AnalysisResult, Area, AppSettings, DestinationId, HistoryEntry, PhotoSet, Reason } from './types';

type Screen = 'home' | 'capture' | 'reason' | 'analyzing' | 'manual' | 'result' | 'detail' | 'done' | 'explore' | 'guides' | 'schedule' | 'mypage';

const EMPTY_PHOTOS: PhotoSet = { whole: null, tag: null, damage: null };
const TABS: Tab[] = ['home', 'explore', 'guides', 'schedule', 'mypage'];

export default function App() {
  const [screen, setScreen] = useState<Screen>('home');
  const [photos, setPhotos] = useState<PhotoSet>(EMPTY_PHOTOS);
  const [reason, setReason] = useState<Reason | null>(null);
  const [result, setResult] = useState<AnalysisResult | null>(null);
  const [resultMode, setResultMode] = useState<AiMode>('demo');
  const [error, setError] = useState<string | null>(null);
  const [selected, setSelected] = useState<DestinationId | null>(null);
  const [history, setHistory] = useState<HistoryEntry[]>(loadHistory);
  const [settings, setSettings] = useState<AppSettings>(loadSettings);
  const [lastEntry, setLastEntry] = useState<HistoryEntry | null>(null);
  const [exploreTab, setExploreTab] = useState<ExploreTab>('hub');
  const [guidesTab, setGuidesTab] = useState<GuidesTab>('articles');
  const [fromDetail, setFromDetail] = useState(false);
  const [serverAi, setServerAi] = useState(false);
  const [me, setMe] = useState<LatLng | null>(null);
  const [locating, setLocating] = useState(false);
  const [locError, setLocError] = useState<string | null>(null);
  /** 記録から見直している場合、その記録のID */
  const [reopenId, setReopenId] = useState<string | null>(null);
  const [manualNotice, setManualNotice] = useState<string | null>(null);
  const [fallbackNotice, setFallbackNotice] = useState<string | null>(null);
  const runId = useRef(0);
  const [settingsOpen, setSettingsOpen] = useState(false);

  useEffect(() => {
    fetchServerStatus().then(setServerAi);
  }, []);
  useEffect(() => {
    saveHistory(history);
  }, [history]);
  useEffect(() => {
    saveSettings(settings);
  }, [settings]);
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [screen, selected]);

  const mode = aiMode(serverAi, !!settings.userApiKey);
  /** 出品文・投稿文の下書きに使うモード（入力判定でも、AIが使えれば下書きはAIで。上限時は自動で定型文へ） */
  const draftMode: AiMode = settings.noAi ? 'manual' : resultMode === 'demo' ? 'demo' : mode;
  const decision = useMemo(() => (result ? decide(result, SELL_SETTINGS) : null), [result]);
  const setArea = (area: Area | null) => setSettings((s) => ({ ...s, area }));

  const locate = async () => {
    setLocating(true);
    setLocError(null);
    try {
      const p = await getCurrentPosition();
      setMe(p);
      const a = await reverseGeocode(p);
      if (a) setSettings((s) => ({ ...s, area: a }));
    } catch (e) {
      setLocError((e as Error).message);
    } finally {
      setLocating(false);
    }
  };
  const geo: GeoState = { me, locating, error: locError, locate };

  /** AIを使わずに、入力した内容とアプリのデータだけで判定する画面へ */
  const toManual = (notice: string | null) => {
    runId.current++;
    setManualNotice(notice);
    setScreen('manual');
  };

  const submitManual = async (input: ManualInputData) => {
    if (!reason) return;
    await ensureBrand(input.brand);
    const res = ruleAnalyze(input, reason);
    setResult(res);
    setResultMode('manual');
    setFallbackNotice(null);
    setSelected(decide(res, SELL_SETTINGS).recommended);
    setReopenId(null);
    setScreen('result');
  };

  const runAnalysis = async (r: Reason) => {
    // AIを使わない設定なら、写真をこの端末で読み取って入力の画面へ
    if (settings.noAi) {
      setReason(r);
      toManual('AIを使わずにデータベースのみで判定します。写真の色・形・傷みはこの端末で読み取りました（画像はどこにも送っていません）。');
      return;
    }
    const m: AiMode = mode;
    const id = ++runId.current;
    setReason(r);
    setError(null);
    setResult(null);
    setFallbackNotice(null);
    setReopenId(null);
    setScreen('analyzing');

    // AI未設定の場合はそのままデータベース＋端末内画像読み取りで自動判定
    if (m === 'manual') {
      const dbRes = await autoDatabaseAnalyze({ photos, reason: r });
      if (id !== runId.current) return;
      setResult(dbRes);
      setResultMode('manual');
      setFallbackNotice('AIが設定されていないため、端末内の画像読み取りと内蔵データベースのみで自動判定しました。');
      setSelected(decide(dbRes, SELL_SETTINGS).recommended);
      setScreen('result');
      return;
    }

    try {
      const res = await analyzeClothing({ photos, reason: r }, m);
      if (id !== runId.current) return;
      setResult(res);
      setResultMode(m);
      setFallbackNotice(null);
      setSelected(decide(res, SELL_SETTINGS).recommended);
      setScreen('result');
    } catch (e) {
      if (id !== runId.current) return;
      // 写真サイズ超過（413）以外は、トークン上限（429）やAI接続不可でも止めずに自動でデータベース判定へ切り替える
      if (e instanceof GeminiError && e.status === 413) {
        setError(e.message);
        return;
      }
      try {
        const dbRes = await autoDatabaseAnalyze({ photos, reason: r });
        if (id !== runId.current) return;
        const isQuota = e instanceof GeminiError && e.status === 429;
        setResult(dbRes);
        setResultMode('manual');
        setFallbackNotice(
          isQuota
            ? 'AIのトークン・利用上限に達したため、自動で「端末内の画像読み取り × データベース判定（7,654ブランド・傷みの辞書・提案カタログ）」に切り替えました。'
            : `AIに接続できなかったため（${(e as Error).message}）、自動でデータベース判定モードに切り替えました。`,
        );
        setSelected(decide(dbRes, SELL_SETTINGS).recommended);
        setScreen('result');
      } catch {
        if (id === runId.current) setError((e as Error).message);
      }
    }
  };

  const startNew = () => {
    runId.current++;
    setPhotos(EMPTY_PHOTOS);
    setReason(null);
    setResult(null);
    setSelected(null);
    setReopenId(null);
    setScreen('capture');
  };

  /** 記録から判定を開き直す（写真はサムネイルだけ残っている） */
  const reopen = async (h: HistoryEntry) => {
    if (!h.result) return;
    runId.current++;
    await ensureBrand(h.result.item.brand);
    setPhotos({ whole: h.thumb, tag: null, damage: null });
    setReason(h.reason ?? null);
    setResult(applyAppraisal(h.result));
    setResultMode(h.aiMode ?? 'gemini');
    setSelected(h.destination);
    setReopenId(h.id);
    setScreen('result');
  };

  const commit = async () => {
    if (!result || !selected) return;
    const expectedNet = selected === 'sell' ? calcSell(result.price, SELL_SETTINGS).net : undefined;
    if (reopenId) {
      // 見直し：同じ記録の行き先と判定を書きかえる（新しい記録は増やさない）
      setHistory((h) =>
        h.map((x) =>
          x.id === reopenId
            ? { ...x, destination: selected, result, reason: reason ?? x.reason, category: result.item.category, brand: result.item.brand, expectedNet, weightKg: WEIGHT_KG[result.item.category] ?? WEIGHT_KG['その他'] }
            : x,
        ),
      );
      setReopenId(null);
      setScreen('mypage');
      return;
    }
    const entry: HistoryEntry = {
      id: `${Date.now()}`,
      date: new Date().toISOString(),
      destination: selected,
      category: result.item.category,
      brand: result.item.brand,
      weightKg: WEIGHT_KG[result.item.category] ?? WEIGHT_KG['その他'],
      thumb: photos.whole ? await makeThumb(photos.whole) : null,
      status: 'todo',
      expectedNet,
      result,
      reason: reason ?? undefined,
      aiMode: resultMode,
    };
    setHistory((h) => [...h, entry]);
    setLastEntry(entry);
    setScreen('done');
  };

  const tab: Tab | null = TABS.includes(screen as Tab) ? (screen as Tab) : null;
  // メニューの画面の上の帯：左はホームなら「やること」の鈴、ほかはホームへ戻る。右は設定
  const gear = (
    <button className="icon-btn" onClick={() => setSettingsOpen(true)} aria-label="設定">
      <SettingsIcon size={24} />
    </button>
  );
  const tabHeader = (ext = false) =>
    screen === 'home' ? (
      <Header
        left={
          <button className="icon-btn bell" onClick={() => setScreen('mypage')} aria-label="やること">
            <Bell size={24} />
            {history.some((h) => h.status === 'todo') && <span className="dot" />}
          </button>
        }
        right={gear}
      />
    ) : (
      <Header onBack={() => setScreen('home')} right={gear} ext={ext} />
    );
  const showNav = !!tab && !(screen === 'explore' && fromDetail);
  const todoCount = history.filter((h) => h.status === 'todo').length;

  let header: React.ReactNode;
  let body: React.ReactNode;
  switch (screen) {
    case 'home':
      header = tabHeader();
      body = (
        <Home
          history={history}
          area={settings.area}
          me={me}
          mode={mode}
          order={settings.homeOrder}
          onOrder={(ids) => setSettings((s) => ({ ...s, homeOrder: ids }))}
          onStart={startNew}
          onGo={(to) => {
            if (to === 'explore') setExploreTab('hub');
            setScreen(to);
          }}
        />
      );
      break;
    case 'capture':
      header = <Header title="服を撮る" step="1/3" onBack={() => setScreen('home')} />;
      body = <Capture photos={photos} onChange={setPhotos} onNext={() => setScreen('reason')} />;
      break;
    case 'reason':
      header = <Header title="着なくなった理由" step="2/3" onBack={() => setScreen('capture')} />;
      body = <ReasonSelect photos={photos} onSelect={(r) => runAnalysis(r)} noAi={!!settings.noAi} onNoAi={(v) => setSettings((s) => ({ ...s, noAi: v }))} />;
      break;
    case 'analyzing':
      header = (
        <Header
          title="判定中"
          step="3/3"
          onBack={() => {
            runId.current++;
            setScreen('reason');
          }}
        />
      );
      body = (
        <Analyzing
          error={error}
          mode={mode}
          onRetry={() => reason && runAnalysis(reason)}
          onManual={() => toManual(error ? `AIで判定できませんでした（${error}）。入力した内容とアプリのデータだけで判定します。` : null)}
        />
      );
      break;
    case 'manual':
      header = <Header title="自分で入力して判定" step="3/3" onBack={() => setScreen('reason')} />;
      body = <ManualInput photos={photos} notice={manualNotice} onSubmit={submitManual} />;
      break;
      case 'result':
      header = <Header title={reopenId ? '判定を見直す' : '判定結果'} onBack={() => setScreen(reopenId ? 'mypage' : 'reason')} right={gear} />;
      body = result && decision && selected && (
        <Result
          result={result}
          decision={decision}
          photos={photos}
          reason={reason}
          selected={selected}
          mode={resultMode}
          fallbackNotice={fallbackNotice}
          onOpenSettings={() => setSettingsOpen(true)}
          onSelect={setSelected}
          onNext={() => setScreen('detail')}
          onEdit={(r) =>
            ensureBrand(r.item.brand).finally(() => {
              const next = resultMode === 'manual' ? recomputeDatabaseResult(r, reason) : applyAppraisal(r);
              setResult(next);
              if (resultMode === 'manual') setSelected(decide(next, SELL_SETTINGS).recommended);
            })
          }
          area={settings.area}
        />
      );
      break;
    case 'detail':
      header = <Header title={selected ? DESTINATIONS[selected].label : ''} onBack={() => setScreen('result')} />;
      body = result && selected && (
        <Detail
          destination={selected}
          result={result}
          geo={geo}
          area={settings.area}
          onArea={setArea}
          onExplore={() => {
            setExploreTab('flea');
            setFromDetail(true);
            setScreen('explore');
          }}
          onDecide={commit}
          decideLabel={reopenId ? 'この行き先で記録を更新する' : undefined}
          reason={reason}
          photo={photos.whole}
          mode={draftMode}
        />
      );
      break;
    case 'done':
      header = <Header />;
      body = lastEntry && <Done entry={lastEntry} total={history.length} onHome={startNew} onMypage={() => setScreen('mypage')} />;
      break;
    case 'explore':
      header = fromDetail ? (
        <Header
          title="さがす"
          onBack={() => {
            setScreen('detail');
            setFromDetail(false);
          }}
        />
      ) : (
        tabHeader()
      );
      body = <Explore area={settings.area} onArea={setArea} tab={exploreTab} onTab={setExploreTab} geo={geo} onSchedule={() => setScreen('schedule')} />;
      break;
    case 'guides':
      header = tabHeader();
      body = <Guides tab={guidesTab} onTab={setGuidesTab} />;
      break;
    case 'schedule':
      header = tabHeader(true);
      body = <Schedule area={settings.area} me={me} geo={geo} />;
      break;
    case 'mypage':
      header = tabHeader();
      body = (
        <MyPage
          history={history}
          onUpdate={(id, patch) => setHistory((h) => h.map((x) => (x.id === id ? { ...x, ...patch } : x)))}
          onRemove={(id) => setHistory((h) => h.filter((x) => x.id !== id))}
          onClear={() => setHistory([])}
          onStart={startNew}
          onOpen={reopen}
        />
      );
      break;
  }

  return (
    <div className={`app ${tab && !(screen === 'explore' && fromDetail) ? `tabbed tab-${screen}` : ''}`}>
      {header}
      <main className={showNav ? 'with-nav' : ''}>{body}</main>
      <SettingsSheet
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        area={settings.area}
        onArea={setArea}
        noAi={!!settings.noAi}
        onNoAi={(v) => setSettings((s) => ({ ...s, noAi: v }))}
        userApiKey={settings.userApiKey ?? ''}
        onUserApiKey={(v) => setSettings((s) => ({ ...s, userApiKey: v.trim() || undefined }))}
        onResetOrder={() => setSettings((s) => ({ ...s, homeOrder: undefined }))}
      />
      {showNav && (
        <BottomNav
          tab={tab}
          badge={todoCount}
          onChange={(t) => {
            setFromDetail(false);
            setScreen(t);
          }}
        />
      )}
    </div>
  );
}
