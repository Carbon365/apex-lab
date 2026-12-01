import { useState } from 'react'
import { Helmet } from './Helmet'
import { cx } from './ui'
import type { Driver } from '../types'

export function DriverImage({
  driver,
  className = '',
  imgClassName = '',
  eager = false,
}: {
  driver: Driver
  className?: string
  imgClassName?: string
  eager?: boolean
}) {
  const [failed, setFailed] = useState(false)
  return (
    <div className={cx('relative overflow-hidden', className)} style={{ backgroundColor: `${driver.color}18` }}>
      {failed ? (
        <div className="flex h-full w-full items-center justify-center">
          <Helmet
            color={driver.color}
            accent={driver.accent}
            number={driver.number}
            code={driver.code}
            className="h-[74%] w-[74%]"
          />
        </div>
      ) : (
        <img
          src={driver.portrait}
          alt={`${driver.name} portrait`}
          loading={eager ? 'eager' : 'lazy'}
          onError={() => setFailed(true)}
          className={cx('h-full w-full object-cover object-top', imgClassName)}
        />
      )}
    </div>
  )
}
