import React, { Component, ErrorInfo, ReactNode } from 'react';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends Component<Props, State> {
  public state: State = {
    hasError: false,
    message: '',
  };

  public static getDerivedStateFromError(error: Error): State {
    return {
      hasError: true,
      message: error.message || 'Непредвиденная ошибка приложения',
    };
  }

  public componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error('Uncaught error:', error, errorInfo);
  }

  private handleReload = () => {
    this.setState({ hasError: false, message: '' });
    window.location.reload();
  };

  public render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#F3F5F8] flex items-center justify-center p-6">
          <div className="max-w-lg w-full bg-white border border-[#E2E8F0] rounded-lg p-6">
            <h1 className="text-lg font-semibold text-[#0F172A]">
              Произошёл сбой при обработке данных
            </h1>
            <p className="mt-2 text-sm text-[#475569] leading-relaxed">
              Не удалось загрузить или сохранить данные. Проверьте подключение к сети или права доступа к учётной записи.
            </p>
            <div className="mt-4 p-3 bg-[#F8FAFC] border border-[#E2E8F0] rounded-md text-xs font-mono-num text-[#334155] break-all">
              {this.state.message}
            </div>
            <div className="mt-5 flex items-center gap-3">
              <button
                type="button"
                onClick={this.handleReload}
                className="px-4 py-2 text-sm font-medium text-white bg-[#0F5C4D] hover:bg-[#0B463B] rounded-md transition-colors duration-150"
              >
                Перезагрузить страницу
              </button>
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
