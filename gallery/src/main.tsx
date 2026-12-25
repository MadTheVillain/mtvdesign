import { createRoot } from "react-dom/client";
import "../../tokens/tokens.css";
import "./gallery.css";
import { App } from "./App";

createRoot(document.getElementById("root")!).render(<App />);
