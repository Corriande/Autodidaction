# 01 · Workspace, navigation and action contracts

Implement through the existing router and command mechanisms where possible. The examples define semantic contracts and do not prescribe a framework. Use J01–J05, J07, J10 and U01–U05.

## Shell and Home

Ordinary launch opens Home. An explicit deep link, open-file operation or authorized resume target takes precedence. Maintain a collapsible destination rail and a single main working area. Open the tutor, contextual details or an accessory list when useful. A learner playing a game should be able to reclaim the space occupied by the reader and chat. Use progressive disclosure for rarely needed controls.

| Region | First visible information | Open or expand |
| --- | --- | --- |
| Header | Active model, status and one meaningful usage value | Switch route, see usage scope and settings |
| Invitation | “What are you studying today?” plus a composer and add material | Start unclassified, pick subject, attach material and inspect prior learning |
| Subjects | Goal or title, relevant due status, last study or practice, specific actions | Open, pin, see all applicable tools or create New subject |
| Continue studying | One exact unfinished destination with supporting context | Other recent activities, including a paused deck or chat |
| Learning state | Save status, size with units and scope, referenced and available sources, chat count | Save, import, inspect data and explore rotating insights |
| Intelligence Refresh | Last successful scope, changes pending and partial errors | Local preview, Quick or Standard and recovery |

On first visit offer Welcome, import, open material and new chat. Show manual setup when no route is connected. Never invent a recommended action for an empty subject. On return deduplicate repeated resume targets by entity and activity ID. Differentiate last study, last practice and last review dates. Use actual timestamps from relevant actions. Opening Home is never practice. For many subjects provide reliable search or browse and stable pins. Preserve the learner’s current selection when a recommendation arrives.

## One action definition

Register a stable ID, purpose, surfaces, accepted target kinds, required inputs, resolver, eligibility predicate and recovery options. Declare visibility policy, effect type, model or source needs, confirmation policy, output type, destination and return behavior. Map existing tools to these definitions. Keep the full list reachable independently of the ranker. The following IDs are illustrative.

| Action | Minimum precondition | Effect and recovery |
| --- | --- | --- |
| review.inspect | Library selected | Local read. Empty schedule shows why. |
| practice.resume | Active attempt ID | Resume that attempt. A stale ID offers history or a deliberate new start. |
| article.prepare | Authorized text or resolvable source | Explain analysis route. Preview only. Missing material offers paste or reconnect. |
| card.save | Valid reviewed item and target | Commit exactly selected data once. Stale input returns to review. |
| source.openAt | Source ID and locator | Resolve identity before seeking. Save a pending destination on reconnect. |
| chat.branch | Visible message ID | Create a branch with its prefix. No replay. |
| refresh.preview | Current state revisions | Compute eligible changes locally. Running the job is a separate action. |

For each invocation carry action ID, initiating surface, active library, target IDs and versions, effective scope, ephemeral draft or selection handle, return location and operation ID. Use logical references in URLs. Keep personal text, grants and local paths out of route strings. Requesting an effect by chat uses the same resolver as clicking it. A clear direct operation can express intent. A suggestion, a quoted instruction and an inspection cannot authorize a write. Enforce review where the particular operation requires it.

## Resolution and execution

1. Resolve the active library and current user selections. Disambiguate targets before inference when possible. Return an actionable reason for unavailable inputs. Do not choose another book or provider silently.
2. Check relevance independently of availability. Use stable pins, immediate opportunities such as due or unfinished work, valid P22 suggestions and deterministic defaults in that order. Deduplicate by action and target. Break ties predictably. An unavailable pin may show a reconnect action. Unsupported suggestions disappear without hiding the tool catalog.
3. On activation reread access, target version and prerequisites. Collect missing input without losing the return location. Present any required transmission or write review. Separate the preview from its authorization token.
4. Execute the scoped operation once. A retry reuses its operation identity. A separate deliberate action gets a new one. Display success only after confirmed completion. Preserve partial results and list unmet requests.
5. Return focus to the invoking control or nearest surviving owner. Refresh derived data from confirmed events. If a target disappeared, explain and offer its surviving parent.

## Continuity contract

Capture reader page and viewport, selection or crop, chat thread and unsent draft, activity ID, deck position, direction, review state, filters and keyboard focus as applicable. Store transient UI details separately from portable learning records. Maintain a stack for nested detours such as proof → diagram → concept → proof. Restore on back, cancel and closing a supporting view. Recheck timer and membership validity before resuming. Handle reload through explicitly persisted progress only. Warn before losing nonrecoverable drafts. Do not put a completed activity back in progress.

## Destination ownership

Chats owns conversations and branching. Sources owns connection and reading. Subjects owns goals and curriculum. Knowledge owns reusable identities, examples and evidence. Practice owns activities. Review owns due reasons and sessions. Learning state owns inspection, correction and transfer. Settings owns provider, tutor, memory, refresh, source and appearance preferences. Surface direct contextual shortcuts without creating independent copies of these operations. Verify each destination can be reached without a recommendation and left without losing the original task.
