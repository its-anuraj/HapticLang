import { useEffect } from 'react';
import { useRouter } from 'expo-router';

export default function QuizIndexRedirect() {
  const router = useRouter();
  useEffect(() => {
    router.replace('/(tabs)/learn');
  }, [router]);
  return null;
}
