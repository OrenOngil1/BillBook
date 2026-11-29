import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import './App.css'
import AppRouter from './routes/AppRouter';
import ErrorBoundary from './components/ErrorBoundary';
import { Provider } from 'react-redux';
import { store } from './store';
import { useAppDispatch } from './store/hooks';
import { useEffect, type ReactNode } from 'react';
import { initializeAuth } from './features/auth/authSlice';

const queryClient = new QueryClient();

function AuthInitializer({ children }: Readonly<{ children: ReactNode }>) {
  const dispatch = useAppDispatch();

  useEffect(() => {
    void dispatch(initializeAuth());
  }, [dispatch]);

  return children;
}

function App() {
  return (
    <Provider store={store}>
      <QueryClientProvider client={queryClient} >
        <ErrorBoundary fallback={<div>Something went wrong</div>}>
          <AuthInitializer>
            <AppRouter />
          </AuthInitializer>
        </ErrorBoundary>
      </QueryClientProvider>
    </Provider>
  )
}

export default App
