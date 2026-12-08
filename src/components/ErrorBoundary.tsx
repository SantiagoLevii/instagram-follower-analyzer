import { Component } from 'preact';
import type { ComponentChildren } from 'preact';

interface Props {
  children: ComponentChildren;
}

interface State {
  error: Error | null;
}

export class ErrorBoundary extends Component<Props, State> {
  state: State = { error: null };

  static getDerivedStateFromError(error: Error): State {
    return { error };
  }

  componentDidCatch(error: Error, info: { componentStack?: string }): void {
    console.error('[IFA] UI crashed:', error, info.componentStack);
  }

  handleReset = (): void => {
    this.setState({ error: null });
  };

  render() {
    if (this.state.error) {
      return (
        <div class="ifa-error-boundary">
          <h3>Something went wrong</h3>
          <p class="ifa-error-boundary__msg">{this.state.error.message}</p>
          <button class="ifa-btn ifa-btn--primary" onClick={this.handleReset}>
            Reset UI
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}
