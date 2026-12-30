/**
 * MarkDock Configuration File
 *
 * Configure your self-hosted PlantUML rendering engine here, or override at
 * build/runtime via environment variables (.env) or inside the Settings modal.
 *
 * Environment overrides:
 *   VITE_PLANTUML_ENABLED="true" | "false"
 *   VITE_PLANTUML_URL="https://plantuml.myhosting.com"
 *   VITE_PLANTUML_FORMAT="svg" | "png"
 */
export interface MarkDockConfig {
  plantuml: {
    /**
     * Set to true to render ```plantuml / ```puml fenced blocks using your server.
     * Kept false by default so MarkDock makes zero external network requests offline.
     */
    enabled: boolean;
    /** Base URL of your self-hosted PlantUML server (no trailing slash). */
    serverUrl: string;
    /** Output diagram format: 'svg' (crisp vector & PDF) or 'png'. */
    format: 'svg' | 'png';
  };
}

export const markdockConfig: MarkDockConfig = {
  plantuml: {
    enabled: false,
    serverUrl: 'https://plantuml.myhosting.com',
    format: 'svg',
  },
};
