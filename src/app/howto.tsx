import { useEffect } from 'react';
import { router, useLocalSearchParams } from 'expo-router';
import { useTranslation } from 'react-i18next';

import { ev, ScreenBoundary } from '@/analytics';
import { Header, Screen, Tutorial } from '@/components';

export default function HowTo() {
  const { t } = useTranslation();
  const { source } = useLocalSearchParams<{ source?: string }>();

  useEffect(() => {
    ev.howtoOpened({ source: source === 'settings' || source === 'setup' ? source : 'home' });
  }, [source]);

  return (
    <ScreenBoundary screen="howto">
      <Screen>
        <Header title={t('howto.title')} />
        <Tutorial
          showSkip={false}
          doneLabel={t('common.done')}
          onDone={() => (router.canGoBack() ? router.back() : router.replace('/home'))}
        />
      </Screen>
    </ScreenBoundary>
  );
}
