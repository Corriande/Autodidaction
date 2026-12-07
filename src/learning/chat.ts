import { environment } from '../app/Environment';
import { tutorRuntime } from '../tutor/runtime';
import { ChatService } from './ChatService';
export const chatService = new ChatService(environment, tutorRuntime);
