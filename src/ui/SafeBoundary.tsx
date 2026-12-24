import { Component, type ReactNode } from 'react';

interface SafeBoundaryProps {
  fallback: ReactNode;
  children: ReactNode;
}

interface SafeBoundaryState {
  hasError: boolean;
}

export class SafeBoundary extends Component<SafeBoundaryProps, SafeBoundaryState> {
  override state: SafeBoundaryState = { hasError: false };

  static getDerivedStateFromError(): SafeBoundaryState {
    return { hasError: true };
  }

  override render() {
    if (this.state.hasError) {
      return this.props.fallback;
    }
    return this.props.children;
  }
}
