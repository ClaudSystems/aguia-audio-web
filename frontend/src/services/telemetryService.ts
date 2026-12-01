/**
 * Serviço de telemetria para comunicação com a VPS
 */
import { VPS_CONFIG } from '../config/vpsConfig';

interface ErrorReport {
    app_version: string;
    os_info: string;
    error_type: string;
    error_message: string;
    stack_trace: string;
    context: string;
    user_id: string;
}

interface TelemetryEvent {
    event_type: string;
    app_version: string;
    os_info: string;
    duration_seconds: number;
    track_count: number;
    recording_mode: string;
    user_id: string;
    extra_data: string;
}

class TelemetryService {
    private baseUrl: string;
    private apiKey: string;

    constructor() {
        this.baseUrl = VPS_CONFIG.baseUrl;
        this.apiKey = VPS_CONFIG.apiKey;
    }

    private async request(endpoint: string, options: RequestInit = {}) {
        try {
            const response = await fetch(`${this.baseUrl}${endpoint}`, {
                ...options,
                headers: {
                    'Content-Type': 'application/json',
                    'X-API-Key': this.apiKey,
                    ...options.headers,
                },
                signal: AbortSignal.timeout(VPS_CONFIG.timeout),
            });

            if (!response.ok) {
                throw new Error(`HTTP ${response.status}`);
            }

            return await response.json();
        } catch (error) {
            console.error('[TELEMETRY] Erro:', error);
            return null;
        }
    }

    async reportError(error: ErrorReport) {
        return this.request(VPS_CONFIG.endpoints.reportError, {
            method: 'POST',
            body: JSON.stringify(error),
        });
    }

    async sendTelemetry(event: TelemetryEvent) {
        return this.request(VPS_CONFIG.endpoints.telemetry, {
            method: 'POST',
            body: JSON.stringify(event),
        });
    }

    async getAnnouncements(appVersion?: string) {
        const query = appVersion ? `?app_version=${appVersion}` : '';
        return this.request(`${VPS_CONFIG.endpoints.announcements}${query}`, {
            method: 'GET',
        });
    }

    async checkLatestVersion() {
        return this.request(VPS_CONFIG.endpoints.latestVersion, {
            method: 'GET',
        });
    }
}

// Exportar instância única
export const telemetryService = new TelemetryService();