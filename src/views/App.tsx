'use client';
import { RouterProvider, useRoute } from '@/lib/router';
import { StoreProvider } from '@/lib/store';
import { Shell } from '@/components/Shell';
import { Home } from './Home';
import { Placeholder } from './Placeholder';

function Routes() {
  const { parts } = useRoute();
  const [a] = parts;
  if (!a) return <Home />;
  return <Placeholder />;
}

export function App() {
  return (
    <StoreProvider>
      <RouterProvider>
        <Shell>
          <Routes />
        </Shell>
      </RouterProvider>
    </StoreProvider>
  );
}
