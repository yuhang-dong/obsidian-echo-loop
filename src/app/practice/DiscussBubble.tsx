import * as React from 'react'
import { DiscussCheckIcon } from './DiscussCheckIcon'
import type { DiscussTurnView } from './discussionTypes'

interface Props {
  turn: DiscussTurnView
}

/** One chat message: host on the left, learner on the right, check attached. */
export function DiscussBubble({ turn }: Props) {
  const user = turn.role === 'user'
  const checked = user && turn.review?.verdict === 'ok'
  return (
    <li className={`el-chat__row el-chat__row--${turn.role}`}>
      {!user && (
        <span className="el-chat__avatar" aria-hidden="true">
          EI
        </span>
      )}
      <div className="el-chat__content">
        <div className="el-chat__line">
          <span className="el-sr-only">{user ? '你：' : '小EI：'}</span>
          <div className="el-chat__bubble">{turn.text}</div>
          {checked && (
            <span
              className="el-chat__check"
              role="img"
              aria-label="没有发现问题"
              title="没有发现问题"
            >
              <DiscussCheckIcon />
            </span>
          )}
        </div>
      </div>
    </li>
  )
}
