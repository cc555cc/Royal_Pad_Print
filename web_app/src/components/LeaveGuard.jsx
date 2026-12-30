import { useEffect } from 'react'
import { useBlocker } from 'react-router'
import { ConfirmDialog } from './ui.jsx'

// Asks before leaving a page that has unsaved changes, or while it is still saving
export default function LeaveGuard({ hasChanges, isSaving }) {
  const active = hasChanges || isSaving
  const blocker = useBlocker(active)

  // Saved while the window was open: nothing to lose any more, so close it
  useEffect(() => {
    if (blocker.state === 'blocked' && !active) blocker.reset()
  }, [blocker, active])

  // Closing or refreshing the browser tab: the browser shows its own message
  useEffect(() => {
    if (!active) return
    const warn = (event) => event.preventDefault()
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [active])

  if (blocker.state !== 'blocked' || !active) return null
  if (isSaving) {
    return (
      <ConfirmDialog title="Still saving" dismissLabel="OK" onDismiss={() => blocker.reset()}>
        Please wait until it’s finished.
      </ConfirmDialog>
    )
  }
  return (
    <ConfirmDialog
      title="Discard changes?"
      confirmLabel="Discard"
      dismissLabel="Keep editing"
      onConfirm={() => blocker.proceed()}
      onDismiss={() => blocker.reset()}
    >
      You have changes that aren’t saved. They will be lost if you leave.
    </ConfirmDialog>
  )
}
