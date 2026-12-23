import { useCallback, useEffect, useMemo, useState } from 'react';

import { keepMealPhoto, mealPhotoUri } from '../services/mealPhotos.service';
import { buildInsights, loadLogs } from '../services/insights.service';
import { addItem, correctItem, markLearned, removeItem, setItemGrams, setItemKcal, setItemPieces } from '../services/mealEdit.service';
import { identificationFor, mealPhoto } from '../services/mealView.service';
import { applyAnswer } from '../services/nutrition.service';
import { memorySize, remember, type TaughtDish } from '../services/personalMemory.service';
import { cachedPhotoData, loadPhotoData } from '../services/photoData.service';
import {
  historyToWeb,
  learnedToWeb,
  mealToWeb,
  savedMealToWeb,
  profileFromWeb,
  profileToWeb,
  todayToWeb,
  type WebAction,
  type WebCapture,
  type WebState,
} from '../services/webState.service';
import type { DayLog, Meal } from '../types/meal';
import type { PipelineResult } from '../types/pipeline';
import { useDayLog } from './useDayLog';
import { useHistory } from './useHistory';
import { useLearned } from './useLearned';
import { useMeal } from './useMeal';
import { useMealEdits } from './useMealEdits';
import { usePipeline } from './usePipeline';
import { useProfile } from './useProfile';
import { useSavedMeal } from './useSavedMeal';

const NO_FOOD = 'No food found in these photos. Try a closer photo of the plate.';

/** Everything the web UI shows, built from the app's own hooks, and the handler for what it sends back. */
export function useWebBridge() {
  const profile = useProfile();
  const pipeline = usePipeline();
  const day = useDayLog();
  const history = useHistory();
  const learned = useLearned();
  const refreshDay = day.refresh;
  const refreshHistory = history.refresh;
  const onSaved = useCallback(() => {
    refreshDay();
    refreshHistory();
  }, [refreshDay, refreshHistory]);
  const meals = useMeal(pipeline.result, onSaved);
  const edits = useMealEdits(pipeline.result, onSaved);
  const savedMeal = useSavedMeal(day.log, onSaved);

  // The pipeline hook keeps its last result and error; these record what the user has already left.
  const [dismissed, setDismissed] = useState<PipelineResult | null>(null);
  const [errorClosed, setErrorClosed] = useState(false);
  const [left, setLeft] = useState<readonly string[]>([]);
  // Bumped when a photo finishes loading, so the state is rebuilt with it.
  const [photoTick, setPhotoTick] = useState(0);

  const { result, status } = pipeline;
  useEffect(() => {
    setLeft([]);
  }, [result]);
  useEffect(() => {
    if (status === 'running') setErrorClosed(false);
  }, [status]);

  const reviewing = status === 'done' && result !== null && result !== dismissed;
  // Each meal as the user has left it: their corrections sit on top of the pipeline's version.
  const views = meals.meals.map((m) => edits.effective(m));
  const loggable = views.filter((m) => m.meal.items.length > 0);
  // Several plates from one run are shown one at a time: the first not yet saved or skipped.
  const current = reviewing ? loggable.find((m) => !m.saved && !left.includes(m.meal.id)) : undefined;
  const currentUri = current && result ? mealPhoto(current.meal, result)?.workUri : undefined;

  const savedUris = useMemo(
    () => new Map((day.log?.meals ?? []).map((m) => [m.id, mealPhotoUri(m.id)])),
    // photoTick: a photo copied on save exists only after the copy, which also bumps the tick.
    [day.log, photoTick]
  );

  useEffect(() => {
    const wanted = [...savedUris.values(), currentUri ?? null].filter((u): u is string => !!u && cachedPhotoData(u) === undefined);
    if (wanted.length === 0) return;
    let alive = true;
    Promise.all(wanted.map(loadPhotoData)).then(() => {
      if (alive) setPhotoTick((t) => t + 1);
    });
    return () => {
      alive = false;
    };
  }, [savedUris, currentUri]);

  // The learning tab reads whole meals, not just daily totals; re-read whenever the history is.
  const [logs, setLogs] = useState<readonly DayLog[]>([]);
  const [recognised, setRecognised] = useState(0);
  useEffect(() => {
    let alive = true;
    Promise.all([loadLogs(), memorySize()])
      .then(([loadedLogs, size]) => {
        if (!alive) return;
        setLogs(loadedLogs);
        setRecognised(size);
      })
      .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, [history.history, learned.items]);

  const capture = useMemo((): WebCapture => {
    if (status === 'running') return { status: 'running', message: pipeline.message || 'Reading photos' };
    if (status === 'error') return errorClosed ? null : { status: 'error', message: pipeline.message };
    if (!reviewing || !result) return null;
    // Meals are built one render after the result lands.
    if (meals.meals.length === 0 && result.groups.some((g) => g.photoIds.length > 0)) return { status: 'running', message: 'Almost there' };
    if (loggable.length === 0) return { status: 'error', message: NO_FOOD };
    if (!current) return null;
    const photo = currentUri ? cachedPhotoData(currentUri) : '';
    if (photo === undefined) return { status: 'running', message: 'Almost there' };
    return { status: 'done', meal: mealToWeb(current.meal, current.saved, result, photo, current.marks), index: loggable.indexOf(current), count: loggable.length };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- loggable/current derive from meals.meals, the edits and left
  }, [status, pipeline.message, errorClosed, reviewing, result, meals.meals, edits.effective, left, currentUri, photoTick]);

  const state = useMemo((): WebState => {
    const photoOf = (mealId: string) => {
      const uri = savedUris.get(mealId);
      return (uri && cachedPhotoData(uri)) || null;
    };
    return {
      profile: profileToWeb(profile.profile, profile.targets),
      today: todayToWeb(day.log, day.totals?.nutrients ?? null, photoOf),
      learned: learnedToWeb(learned.items),
      history: historyToWeb(history.history),
      capture,
      viewing: savedMeal.viewing
        ? { meal: savedMealToWeb(savedMeal.viewing.meal, photoOf(savedMeal.viewing.meal.id) ?? '', savedMeal.viewing.note) }
        : null,
      insights: buildInsights(logs, learned.items, recognised, profile.targets, photoOf),
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- photoTick stands in for the photo cache
  }, [profile.profile, profile.targets, day.log, day.totals, learned.items, history.history, capture, savedUris, photoTick, logs, recognised, savedMeal.viewing]);

  const viewOf = (mealId: string) => views.find((v) => v.meal.id === mealId)?.meal;

  /** A correction is shown at once, listed under what Buddy learned, and remembered against the crop for next time. */
  const correct = (meal: Meal, itemId: string, dish: TaughtDish) => {
    const item = meal.items.find((i) => i.regionId === itemId);
    if (!item) return;
    const embedding = result ? identificationFor(item, result)?.embedding : undefined;
    edits.apply(meal, (m) => correctItem(m, itemId, dish), itemId, embedding ? `This is ${dish.label}. I'll recognise it next time.` : `This is ${dish.label}.`);
    learned.addNote(`dish:${item.label.toLowerCase()}`, dish.label, `What looked like ${item.label.toLowerCase()} is ${dish.label}`);
    // Best effort: the correction already stands for this meal even if it cannot be stored for later.
    if (embedding) remember(embedding, dish).catch(() => undefined);
  };

  /** True when the action was about the reopened saved meal and has been applied to it. */
  const editSaved = (action: WebAction): boolean => {
    const open = savedMeal.viewing?.meal;
    if (!open || !('mealId' in action) || action.mealId !== open.id) return false;
    switch (action.type) {
      case 'correctItem': {
        const item = open.items.find((i) => i.regionId === action.itemId);
        if (!item) return true;
        const dish = { className: action.className, code: action.code, label: action.label };
        savedMeal.edit((m) => correctItem(m, action.itemId, dish), `This is ${dish.label}.`);
        // No personal-memory entry here: a saved meal no longer has its crop embedding to remember against.
        learned.addNote(`dish:${item.label.toLowerCase()}`, dish.label, `What looked like ${item.label.toLowerCase()} is ${dish.label}`);
        return true;
      }
      case 'setItemGrams':
        savedMeal.edit((m) => setItemGrams(m, action.itemId, action.grams), null);
        return true;
      case 'setItemKcal':
        savedMeal.edit((m) => setItemKcal(m, action.itemId, action.kcal), null);
        return true;
      case 'setItemPieces':
        savedMeal.edit((m) => setItemPieces(m, action.itemId, action.count), null);
        return true;
      case 'addItem':
        savedMeal.edit((m) => addItem(m, { className: action.className, code: action.code, label: action.label }), `Added ${action.label}.`);
        return true;
      case 'removeItem':
        savedMeal.edit((m) => removeItem(m, action.itemId), null);
        return true;
      case 'answer':
        savedMeal.edit((m) => applyAnswer(m, action.choice), null);
        return true;
      default:
        return false;
    }
  };

  const dispatch = (action: WebAction) => {
    if (editSaved(action)) return;
    switch (action.type) {
      case 'openMeal':
        savedMeal.open(action.mealId);
        return;
      case 'updateMeal':
        savedMeal.update();
        return;
      case 'closeMeal':
        savedMeal.close();
        return;
      case 'deleteMeal':
        savedMeal.remove(action.mealId);
        return;
      case 'correctItem': {
        const meal = viewOf(action.mealId);
        if (meal) correct(meal, action.itemId, { className: action.className, code: action.code, label: action.label });
        return;
      }
      case 'addItem': {
        const meal = viewOf(action.mealId);
        if (meal) edits.apply(meal, (m) => addItem(m, { className: action.className, code: action.code, label: action.label }), null, `Added ${action.label}.`);
        return;
      }
      case 'setItemGrams':
      case 'setItemKcal':
      case 'setItemPieces':
      case 'removeItem': {
        const meal = viewOf(action.mealId);
        if (!meal) return;
        const edit =
          action.type === 'setItemGrams'
            ? (m: Meal) => setItemGrams(m, action.itemId, action.grams)
            : action.type === 'setItemKcal'
              ? (m: Meal) => setItemKcal(m, action.itemId, action.kcal)
              : action.type === 'setItemPieces'
                ? (m: Meal) => setItemPieces(m, action.itemId, action.count)
                : (m: Meal) => removeItem(m, action.itemId);
        edits.apply(meal, edit, action.type === 'removeItem' || (action.type === 'setItemPieces' && action.count === 0) ? null : action.itemId, null);
        return;
      }
      case 'saveProfile': {
        const next = profileFromWeb(action.profile);
        if (next) profile.save(next);
        return;
      }
      case 'takePhoto':
        pipeline.takePhoto();
        return;
      case 'choosePhotos':
        pipeline.pickPhotos();
        return;
      case 'answer': {
        const meal = viewOf(action.mealId);
        const asked = meal?.items.find((i) => i.regionId === meal.question?.regionId);
        if (asked) learned.add(asked.label, action.choice);
        // An edited meal lives in the overlay, so the answer has to land there too.
        if (meal && edits.has(action.mealId)) edits.apply(meal, (m) => applyAnswer(m, action.choice), null, null);
        else meals.answer(action.mealId, action.choice);
        return;
      }
      case 'saveMeal': {
        const meal = meals.meals.find((m) => m.meal.id === action.mealId)?.meal;
        const uri = meal && result ? mealPhoto(meal, result)?.workUri : undefined;
        // The photo is copied first so Home can show it as soon as the log is re-read.
        const copied = meal && uri ? keepMealPhoto(meal.id, uri) : Promise.resolve();
        copied.finally(() => {
          setPhotoTick((t) => t + 1);
          if (edits.save(action.mealId)) return;
          // Items named from personal memory are flagged on the saved copy, so accuracy can count them.
          const recalled = meal && result ? meal.items.filter((i) => identificationFor(i, result)?.learned).map((i) => i.regionId) : [];
          if (meal && recalled.length > 0) edits.saveDirect(markLearned(meal, recalled));
          else meals.save(action.mealId);
        });
        return;
      }
      case 'closeCapture':
        if (status === 'error') setErrorClosed(true);
        else if (current) setLeft((ids) => [...ids, current.meal.id]);
        else setDismissed(result);
        return;
      case 'forget':
        learned.forget(action.id);
        return;
      case 'ready':
      case 'editProfile':
        // 'ready' is handled by the screen (it pushes state); the page runs its own profile editor.
        return;
    }
  };

  return { state, dispatch };
}
