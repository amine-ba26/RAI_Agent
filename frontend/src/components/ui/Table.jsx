import { useEffect, useMemo, useState } from 'react'
import { ArrowDown, ArrowUp, ArrowUpDown, RotateCcw, SlidersHorizontal } from 'lucide-react'
import { cn } from '../../utils/cn'
import Alert from './Alert'
import Button from './Button'
import EmptyState from './EmptyState'
import Pagination from './Pagination'
import SearchBar from './SearchBar'
import Skeleton from './Skeleton'

function compareValues(left, right) {
  if (left === right) return 0
  if (left === null || left === undefined) return 1
  if (right === null || right === undefined) return -1
  if (typeof left === 'number' && typeof right === 'number') return left - right
  return String(left).localeCompare(String(right), 'fr', { numeric: true, sensitivity: 'base' })
}

export default function DataTable({
  columns,
  data = [],
  rowKey = 'id',
  loading = false,
  error = null,
  onRetry,
  emptyTitle = 'Aucun résultat',
  emptyDescription,
  emptyIcon,
  emptyAction,
  searchable = true,
  searchPlaceholder = 'Rechercher…',
  searchKeys,
  filters,
  activeFilterCount = 0,
  onClearFilters,
  toolbar,
  mobileRender,
  onRowClick,
  initialPageSize = 10,
  pageSizeOptions = [10, 20, 50],
  rowClassName,
}) {
  const [search, setSearch] = useState('')
  const [sort, setSort] = useState({ key: null, direction: 'asc' })
  const [page, setPage] = useState(1)
  const [pageSize, setPageSize] = useState(initialPageSize)

  const getRowKey = (row, index) => (typeof rowKey === 'function' ? rowKey(row) : row[rowKey] ?? index)

  const filtered = useMemo(() => {
    if (!search.trim()) return data
    const needle = search.trim().toLowerCase()
    const keys = searchKeys || columns.map((column) => column.key)
    return data.filter((row) =>
      keys.some((key) => {
        const value = row[key]
        if (value === null || value === undefined) return false
        if (typeof value === 'object') return false
        return String(value).toLowerCase().includes(needle)
      }),
    )
  }, [data, search, searchKeys, columns])

  const sorted = useMemo(() => {
    if (!sort.key) return filtered
    const column = columns.find((item) => item.key === sort.key)
    const accessor = column?.sortValue || ((row) => row[sort.key])
    const copy = [...filtered]
    copy.sort((left, right) => {
      const result = compareValues(accessor(left), accessor(right))
      return sort.direction === 'asc' ? result : -result
    })
    return copy
  }, [filtered, sort, columns])

  const pageCount = Math.max(1, Math.ceil(sorted.length / pageSize))
  const safePage = Math.min(page, pageCount)
  const paginated = sorted.slice((safePage - 1) * pageSize, safePage * pageSize)

  useEffect(() => {
    setPage(1)
  }, [search, pageSize, data.length])

  useEffect(() => {
    if (page > pageCount) setPage(pageCount)
  }, [page, pageCount])

  const toggleSort = (column) => {
    if (!column.sortable) return
    setSort((current) => {
      if (current.key !== column.key) return { key: column.key, direction: 'asc' }
      if (current.direction === 'asc') return { key: column.key, direction: 'desc' }
      return { key: null, direction: 'asc' }
    })
  }

  const clearAll = () => {
    setSearch('')
    setSort({ key: null, direction: 'asc' })
    onClearFilters?.()
  }

  const hasActiveFilters = Boolean(search) || activeFilterCount > 0

  return (
    <div className="surface overflow-hidden">
      {(searchable || filters || toolbar) && (
        <div className="flex flex-col gap-3 border-b border-ink-100 px-4 py-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
            {searchable ? (
              <SearchBar
                value={search}
                onChange={setSearch}
                placeholder={searchPlaceholder}
                className="sm:w-72"
              />
            ) : null}
            {filters ? (
              <div className="flex items-center gap-2">
                <SlidersHorizontal className="hidden h-4 w-4 text-ink-400 sm:block" />
                {filters}
              </div>
            ) : null}
            {hasActiveFilters ? (
              <Button variant="ghost" size="sm" icon={RotateCcw} onClick={clearAll}>
                Réinitialiser
              </Button>
            ) : null}
          </div>
          {toolbar ? <div className="flex items-center gap-2">{toolbar}</div> : null}
        </div>
      )}

      {error ? (
        <div className="p-4">
          <Alert tone="danger" title="Erreur de chargement">
            <p>{error}</p>
            {onRetry ? (
              <Button variant="outline" size="sm" className="mt-3" onClick={onRetry}>
                Réessayer
              </Button>
            ) : null}
          </Alert>
        </div>
      ) : loading ? (
        <div className="space-y-2 p-4">
          {Array.from({ length: 4 }).map((_, index) => (
            <div key={index} className="flex items-center gap-4 rounded-lg border border-ink-100 p-3">
              <Skeleton className="h-8 w-8 rounded-lg" />
              <Skeleton className="h-3 w-1/3" />
              <Skeleton className="ml-auto h-3 w-20" />
            </div>
          ))}
        </div>
      ) : sorted.length === 0 ? (
        <EmptyState
          icon={emptyIcon}
          title={hasActiveFilters ? 'Aucun résultat pour ces filtres' : emptyTitle}
          description={
            hasActiveFilters
              ? 'Modifiez ou réinitialisez les filtres pour afficher des résultats.'
              : emptyDescription
          }
          action={hasActiveFilters ? null : emptyAction}
        />
      ) : (
        <>
          <div className="hidden overflow-x-auto md:block">
            <table className="w-full min-w-[640px] border-collapse text-left">
              <thead>
                <tr className="border-b border-ink-100 bg-ink-50/60">
                  {columns.map((column) => (
                    <th
                      key={column.key}
                      scope="col"
                      className={cn(
                        'px-4 py-2.5 text-[11px] font-semibold uppercase tracking-wide text-ink-500',
                        column.headerClassName,
                      )}
                    >
                      {column.sortable ? (
                        <button
                          type="button"
                          onClick={() => toggleSort(column)}
                          className="inline-flex items-center gap-1 hover:text-ink-800"
                        >
                          {column.header}
                          {sort.key === column.key ? (
                            sort.direction === 'asc' ? (
                              <ArrowUp className="h-3 w-3" />
                            ) : (
                              <ArrowDown className="h-3 w-3" />
                            )
                          ) : (
                            <ArrowUpDown className="h-3 w-3 opacity-40" />
                          )}
                        </button>
                      ) : (
                        column.header
                      )}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {paginated.map((row, index) => (
                  <tr
                    key={getRowKey(row, index)}
                    onClick={onRowClick ? () => onRowClick(row) : undefined}
                    className={cn(
                      'border-b border-ink-100 last:border-0 transition-colors',
                      onRowClick && 'cursor-pointer hover:bg-ink-50/70',
                      rowClassName?.(row),
                    )}
                  >
                    {columns.map((column) => (
                      <td key={column.key} className={cn('px-4 py-3 text-sm text-ink-700', column.className)}>
                        {column.render ? column.render(row) : row[column.key] ?? '—'}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="divide-y divide-ink-100 md:hidden">
            {paginated.map((row, index) =>
              mobileRender ? (
                <div key={getRowKey(row, index)} onClick={onRowClick ? () => onRowClick(row) : undefined}>
                  {mobileRender(row)}
                </div>
              ) : (
                <div key={getRowKey(row, index)} className="space-y-2 p-4">
                  {columns.map((column) => (
                    <div key={column.key} className="flex items-start justify-between gap-3 text-sm">
                      <span className="text-xs font-medium text-ink-500">{column.header}</span>
                      <span className="text-right text-ink-800">
                        {column.render ? column.render(row) : row[column.key] ?? '—'}
                      </span>
                    </div>
                  ))}
                </div>
              ),
            )}
          </div>

          <Pagination
            page={safePage}
            pageCount={pageCount}
            pageSize={pageSize}
            total={sorted.length}
            onPageChange={setPage}
            onPageSizeChange={setPageSize}
            pageSizeOptions={pageSizeOptions}
          />
        </>
      )}
    </div>
  )
}
