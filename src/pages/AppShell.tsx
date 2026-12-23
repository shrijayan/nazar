import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';

import { TabBar, type Tab } from '../components/ui/TabBar';
import { colors, tint } from '../design/tokens';
import { useDayLog } from '../hooks/useDayLog';
import { useLearned } from '../hooks/useLearned';
import { useMeal } from '../hooks/useMeal';
import { usePipeline } from '../hooks/usePipeline';
import { useProfile } from '../hooks/useProfile';
import { keepMealPhoto } from '../services/mealPhotos.service';
import { mealPhoto } from '../services/mealView.service';
import type { Meal, PortionAnswer } from '../types/meal';
import type { PipelineResult } from '../types/pipeline';
import type { Profile } from '../types/profile';
import { CaptureScreen } from './CaptureScreen';
import { MealScreen } from './MealScreen';
import { OnboardingScreen } from './OnboardingScreen';
import { ProcessingScreen } from './ProcessingScreen';
import { TodayScreen } from './TodayScreen';
import { TrendsScreen } from './TrendsScreen';

/** Which screen is in front. */
export function AppShell() {
  const profile = useProfile();
  const pipeline = usePipeline();
  const day = useDayLog();
  const meals = useMeal(pipeline.result, day.refresh);
  const learned = useLearned();

  const [tab, setTab] = useState<Tab>('today');
  const [editing, setEditing] = useState(false);
  const [adding, setAdding] = useState(false);
  // The capture reveal comes first; the meal opens from it.
  const [opened, setOpened] = useState<PipelineResult | null>(null);
  // The pipeline hook keeps its last result and error; these record which ones the user has left.
  const [closedResult, setClosedResult] = useState<PipelineResult | null>(null);
  const [errorClosed, setErrorClosed] = useState(false);
  const reviewing = pipeline.status === 'done' && pipeline.result !== closedResult;
  const errorShown = pipeline.status === 'error' && !errorClosed;

  useEffect(() => {
    if (pipeline.status === 'running') setErrorClosed(false);
  }, [pipeline.status]);

  const loggable = meals.meals.filter((m) => m.meal.items.length > 0);
  const allSaved = loggable.length > 0 && loggable.every((m) => m.saved);
  const { result } = pipeline;
  useEffect(() => {
    // Every plate of this run is in the log, so the review is over.
    if (allSaved) {
      setClosedResult(result);
      setTab('today');
    }
  }, [allSaved, result]);

  const answer = (meal: Meal, choice: PortionAnswer) => {
    const asked = meal.items.find((i) => i.regionId === meal.question?.regionId);
    if (asked) learned.add(asked.label, choice);
    meals.answer(meal.id, choice);
  };

  const save = (id: string) => {
    const meal = meals.meals.find((m) => m.meal.id === id)?.meal;
    const photo = meal ? mealPhoto(meal, result) : undefined;
    // Not awaited: the thumbnail is a nicety and must not hold up the log.
    if (meal && photo) keepMealPhoto(meal.id, photo.workUri);
    meals.save(id);
  };

  const saveProfile = async (next: Profile) => {
    if (await profile.save(next)) setEditing(false);
  };

  if (profile.loading) return <View style={styles.blank} />;

  if (!profile.profile || !profile.targets || editing) {
    return (
      <>
        <StatusBar style="dark" />
        <OnboardingScreen
          initial={profile.profile}
          error={profile.error}
          onDone={saveProfile}
          onCancel={profile.profile ? () => setEditing(false) : undefined}
        />
      </>
    );
  }

  if (pipeline.status === 'running' || errorShown) {
    return (
      <ProcessingScreen
        message={pipeline.message}
        failed={pipeline.status === 'error'}
        onRetry={pipeline.pickPhotos}
        onClose={() => setErrorClosed(true)}
      />
    );
  }

  const first = loggable[0]?.meal;
  if (reviewing && result && first && opened !== result) {
    return <CaptureScreen meal={first} plates={loggable.length} result={result} onOpen={() => setOpened(result)} />;
  }

  // Meals are built one render after the result lands; stay dark instead of flashing the meal screen.
  const building = reviewing && result && opened !== result && meals.meals.length === 0 && result.groups.some((g) => g.photoIds.length > 0);
  if (building) return <View style={styles.dark} />;

  if (reviewing) {
    return (
      <>
        <StatusBar style="dark" />
        <MealScreen
          meals={meals.meals}
          result={pipeline.result}
          onAnswer={answer}
          onSave={save}
          onClose={() => setClosedResult(pipeline.result)}
        />
      </>
    );
  }

  return (
    <View style={styles.blank}>
      <StatusBar style="dark" />
      {tab === 'today' ? (
        <TodayScreen
          targets={profile.targets}
          log={day.log}
          totals={day.totals}
          error={day.error}
          learned={learned.items}
          onForget={learned.forget}
          onAdd={() => setAdding(true)}
          onEditProfile={() => setEditing(true)}
        />
      ) : (
        <TrendsScreen targets={profile.targets} />
      )}
      <TabBar
        tab={tab}
        onChange={setTab}
        adding={adding}
        onAdding={setAdding}
        onTakePhoto={pipeline.takePhoto}
        onChoosePhotos={pipeline.pickPhotos}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  blank: { flex: 1, backgroundColor: colors.background },
  dark: { flex: 1, backgroundColor: tint.night },
});
