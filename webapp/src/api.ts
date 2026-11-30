// Sends a voice message exactly as the mobile app does: upload the m4a with /api/v4/files, then create a normal
// post that only carries its file id. The webapp shows the new post when the server broadcasts it.

type FileUploadResponse = {file_infos: Array<{id: string}>};

export function apiUrl(path: string) {
    // window.basename is set by the webapp when Mattermost runs under a subpath.
    const base = (window as Window & {basename?: string}).basename ?? '';
    return `${base.replace(/\/$/, '')}/api/v4${path}`;
}

function csrfToken() {
    const match = document.cookie.match(/(?:^|;\s*)MMCSRF=([^;]+)/);
    return match ? decodeURIComponent(match[1]) : '';
}

async function request<T>(path: string, init: RequestInit): Promise<T> {
    const response = await fetch(apiUrl(path), {
        ...init,
        credentials: 'include',
        headers: {
            'X-Requested-With': 'XMLHttpRequest',
            'X-CSRF-Token': csrfToken(),
            ...init.headers,
        },
    });
    if (!response.ok) {
        let message = `Request failed with status ${response.status}`;
        try {
            const body = await response.json();
            message = body.message || message;
        } catch {
            // Keep the status message.
        }
        throw new Error(message);
    }
    return response.json();
}

export async function sendVoiceMessage(file: File, channelId: string, rootId: string) {
    const clientId = crypto.randomUUID();
    const form = new FormData();
    form.append('channel_id', channelId);
    form.append('client_ids', clientId);
    form.append('files', file, file.name);
    const uploaded = await request<FileUploadResponse>('/files', {method: 'POST', body: form});
    const fileId = uploaded.file_infos[0]?.id;
    if (!fileId) {
        throw new Error('The voice message was not uploaded');
    }
    await request('/posts', {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({channel_id: channelId, root_id: rootId, message: '', file_ids: [fileId]}),
    });
}
