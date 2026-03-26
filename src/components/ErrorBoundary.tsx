import { Component, type ErrorInfo, type ReactNode } from 'react';
import Button from './Button';
import Logo from './Logo';

interface Props {
  children?: ReactNode;
}

interface State {
  hasError: boolean;
  error?: Error;
}

export class ErrorBoundary extends Component<Props, State> {
  public state: State = {
    hasError: false
  };

  public static getDerivedStateFromError(error: Error): State {
    return { hasError: true, error };
  }

  public componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error('Uncaught error:', error, errorInfo);
  }

  public render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#F5F5F5] dark:bg-[#1A1A1A] flex flex-col items-center justify-center p-4 font-sans">
          <div className="bg-white dark:bg-[#222222] rounded-[24px] p-8 md:p-10 max-w-[420px] w-full text-center shadow-[0_8px_30px_rgb(0,0,0,0.04)] dark:shadow-none border border-[#EBEDF0] dark:border-white/5">
            <div className="flex justify-center mb-6">
              <Logo />
            </div>
            <div className="w-20 h-20 bg-[#F5F5F5] dark:bg-white/5 rounded-full flex items-center justify-center mx-auto mb-6">
              <span className="text-4xl">🛠️</span>
            </div>
            <h2 className="text-2xl font-bold text-[#1A1A1A] dark:text-white mb-3">
              Упс, небольшая заминка
            </h2>
            <p className="text-[#9299A2] mb-8 text-[15px] leading-relaxed">
              Произошла непредвиденная ошибка. Мы уже получили отчёт и работаем над решением.
            </p>
            <Button onClick={() => window.location.reload()}>
              Перезагрузить страницу
            </Button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}

