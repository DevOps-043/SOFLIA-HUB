import { contextBridge, ipcRenderer } from 'electron';
import { exposeDisplayMediaPickerApi } from './preload/display-media-api';
import { exposeStudioCaptureApi } from './preload/studio-capture-api';
import { exposeStudioOutputApi, exposeStudioOutputReceiverApi } from './preload/studio-output-api';
import { exposeOrbGuidanceApi } from './preload/orb-guidance-api';
import { exposeAgentActivityApi } from './preload/agent-activity-api';
import { exposeAgentRuntimeApi } from './preload/agent-runtime-api';
import { exposeBackgroundTeamsApi } from './preload/background-teams-api';
import { exposeArtifactViewerApi } from './preload/artifact-viewer-api';
import { exposeAuthApis } from './preload/auth-apis';
import { exposeLearningLiveApi } from './preload/learning-live-api';
import { exposeCalendarApi } from './preload/calendar-api';
import { exposeGroundingApi } from './preload/grounding-api';
import { exposeOpenAIRuntime } from './preload/openai-runtime-api';
import { exposeImageGenerationApi } from './preload/image-generation-api';
import { exposeFlowInferenceApi } from './preload/flow-inference-api';
import { exposeGeminiConversation } from './preload/gemini-conversation-api';
import { exposeComputerApis } from './preload/computer-apis';
import {
  exposeCommunicationHubApi,
  exposeMonitoringApi,
  exposeWhatsAppApi,
} from './preload/communication-apis';
import { exposeCoreApis } from './preload/core-apis';
import { exposeDesktopApi } from './preload/desktop-apis';
import { exposeDesktopContextApi } from './preload/desktop-context-api';
import { exposeGoogleApis } from './preload/google-apis';
import { exposeIntegratedBrowserApi } from './preload/integrated-browser-api';
import { exposeProjectHubApi } from './preload/project-hub-api';
import { exposeRemoteApis } from './preload/remote-apis';
import { runtimeConfig } from './preload/runtime-config';
import { createSafeIpc } from './preload/safe-ipc';
import { exposeMediaInputApi } from './preload/media-input-api';
import { exposeSkillWorkspaceApi } from './preload/skill-workspace-api';
import {
  assertContextIsolation,
  injectCSP,
} from './preload/security';
import { exposeUtilityApis } from './preload/utility-apis';
import { exposeTeleprompterApi, exposeTeleprompterViewApi } from './preload/teleprompter-api';
import { exposeWorkflowApis } from './preload/workflow-apis';

assertContextIsolation();
injectCSP();

const safeIpc = createSafeIpc(ipcRenderer);
if (process.argv.includes('--studio-output')) {
  exposeStudioOutputReceiverApi(contextBridge, safeIpc);
} else if (process.argv.includes('--teleprompter')) {
  // Mínimo privilegio: la ventana del teleprompter solo ve su propia API.
  exposeTeleprompterViewApi(contextBridge, safeIpc);
} else if (process.argv.includes('--display-media-picker')) {
  exposeDisplayMediaPickerApi(contextBridge, safeIpc);
} else {
  exposeStudioCaptureApi(contextBridge, safeIpc);
  exposeStudioOutputApi(contextBridge, safeIpc);
  exposeOrbGuidanceApi(contextBridge, safeIpc);
  exposeAgentActivityApi(contextBridge, safeIpc);
  exposeAgentRuntimeApi(contextBridge, safeIpc);
  exposeBackgroundTeamsApi(contextBridge, safeIpc);
  exposeArtifactViewerApi(contextBridge, safeIpc);

  exposeCoreApis(contextBridge, ipcRenderer, safeIpc, runtimeConfig);
  exposeComputerApis(contextBridge, safeIpc);
  exposeRemoteApis(contextBridge, safeIpc);
  exposeWorkflowApis(contextBridge, safeIpc);
  exposeCommunicationHubApi(contextBridge, safeIpc);
  exposeWhatsAppApi(contextBridge, safeIpc);
  exposeMonitoringApi(contextBridge, safeIpc);
  exposeCalendarApi(contextBridge, safeIpc);
  exposeGroundingApi(contextBridge, safeIpc);
  exposeOpenAIRuntime(contextBridge, safeIpc);
  exposeImageGenerationApi(contextBridge, safeIpc);
  exposeFlowInferenceApi(contextBridge, safeIpc);
  exposeGeminiConversation(contextBridge, safeIpc);
  exposeGoogleApis(contextBridge, safeIpc);
  exposeIntegratedBrowserApi(contextBridge, safeIpc);
  exposeProjectHubApi(contextBridge, safeIpc);
  exposeSkillWorkspaceApi(contextBridge, safeIpc);
  exposeMediaInputApi(contextBridge, safeIpc);
  exposeDesktopApi(contextBridge, safeIpc);
  exposeDesktopContextApi(contextBridge, safeIpc);
  exposeUtilityApis(contextBridge, safeIpc);
  exposeAuthApis(contextBridge, safeIpc);
  exposeLearningLiveApi(contextBridge, safeIpc);
  exposeTeleprompterApi(contextBridge, safeIpc);
}
