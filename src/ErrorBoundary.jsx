import { Component } from "react";
import { Screen, T2, primary } from "./theme.jsx";

// Fanger krasj, slik at brukeren får en vei videre i stedet for en blank side.
export default class ErrorBoundary extends Component {
  state = { crashed: false };
  static getDerivedStateFromError() { return { crashed: true }; }
  componentDidCatch(error, info) { console.error("startlista krasjet:", error, info); }
  render() {
    if (!this.state.crashed) return this.props.children;
    return (
      <Screen>
        <div role="alert">
          <div style={{ fontSize: 18, fontWeight: 700, letterSpacing: "-0.4px", marginBottom: 26 }}>startlista</div>
          <h1 style={{ fontSize: 28, fontWeight: 500, letterSpacing: "-0.03em", margin: "0 0 8px" }}>Noe gikk galt</h1>
          <div style={{ fontSize: 14, color: T2, lineHeight: 1.5, marginBottom: 22 }}>Løpene dine er trygt lagret. Last siden på nytt for å fortsette.</div>
          <button onClick={() => window.location.assign("/")} style={primary}>Last på nytt</button>
        </div>
      </Screen>
    );
  }
}
