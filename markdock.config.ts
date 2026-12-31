/**
 * MarkDock Configuration File
 *
 * Configure your self-hosted PlantUML rendering engine here, or override at
 * build/runtime via environment variables (.env) or inside the Settings modal.
 *
 * Environment overrides:
 *   VITE_PLANTUML_ENABLED="true" | "false"
 *   VITE_PLANTUML_URL="https://www.plantuml.com/plantuml"
 *   VITE_PLANTUML_FORMAT="svg" | "png"
 */
export interface MarkDockConfig {
  plantuml: {
    /**
     * Set to true to render ```plantuml / ```puml fenced blocks using your server.
     */
    enabled: boolean;
    /** Base URL of your PlantUML server (no trailing slash). */
    serverUrl: string;
    /** Output diagram format: 'svg' (crisp vector & PDF) or 'png'. */
    format: 'svg' | 'png';
  };
}

export const markdockConfig: MarkDockConfig = {
  plantuml: {
    enabled: true,
    serverUrl: 'https://www.plantuml.com/plantuml',
    format: 'svg',
  },
};
