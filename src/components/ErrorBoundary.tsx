import { Component, type ErrorInfo, type ReactNode } from "react";
import { clearLocalDraft } from "../data/localStore";

type Props = { children: ReactNode };
type State = { hasError: boolean; message: string };

export class ErrorBoundary extends Component<Props, State> {
  state: State = { hasError: false, message: "" };

  static getDerivedStateFromError(error: unknown): State {
    return {
      hasError: true,
      message: error instanceof Error ? error.message : "An unexpected error occurred.",
    };
  }

  componentDidCatch(error: unknown, info: ErrorInfo) {
    console.error("Nuryn sheet error:", error, info.componentStack);
  }

  render() {
    if (!this.state.hasError) return this.props.children;
    return (
      <div className="modal-backdrop" role="alertdialog" aria-modal="true" aria-label="Application recovery">
        <div className="modal-card">
          <h2>Something went wrong</h2>
          <p>{this.state.message}</p>
          <p>Your saved students remain safe in browser storage. You can reload or clear the open draft.</p>
          <div className="modal-actions">
            <button
              type="button"
              className="toolbar-btn toolbar-btn-primary"
              onClick={() => window.location.reload()}
            >
              Reload
            </button>
            <button
              type="button"
              className="toolbar-btn toolbar-btn-danger"
              onClick={() => {
                clearLocalDraft();
                window.location.reload();
              }}
            >
              Reset open draft
            </button>
          </div>
        </div>
      </div>
    );
  }
}
