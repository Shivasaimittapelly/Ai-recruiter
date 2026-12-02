'use client';

import { HTMLAttributes, forwardRef, useState } from 'react';
import { clsx } from 'clsx';
import { ChevronDown, ChevronRight } from 'lucide-react';

interface Column<T> {
  key: string;
  header: string;
  render?: (row: T) => React.ReactNode;
  className?: string;
}

interface TableProps<T> extends HTMLAttributes<HTMLTableElement> {
  columns: Column<T>[];
  data: T[];
  keyExtractor: (row: T) => string;
  emptyMessage?: string;
  striped?: boolean;
  hoverable?: boolean;
  onRowClick?: (row: T) => void;
  expandable?: boolean;
  renderExpanded?: (row: T) => React.ReactNode;
}

export function Table<T>({
  columns,
  data,
  keyExtractor,
  emptyMessage = 'No data available',
  striped = true,
  hoverable = true,
  onRowClick,
  expandable = false,
  renderExpanded,
  className,
  ...props
}: TableProps<T>) {
  const [expandedRows, setExpandedRows] = useState<Set<string>>(new Set());

  const canExpand = expandable && typeof renderExpanded === 'function';
  const colSpan = columns.length + (canExpand ? 1 : 0);

  const toggleRow = (row: T) => {
    const key = keyExtractor(row);
    setExpandedRows((prev) => {
      const next = new Set(prev);
      if (next.has(key)) {
        next.delete(key);
      } else {
        next.add(key);
      }
      return next;
    });
  };

  return (
    <div className="overflow-x-auto">
      <table className={clsx('w-full text-sm', className)} {...props}>
        <thead className="bg-gray-50 dark:bg-gray-800/50 border-b border-gray-200 dark:border-gray-700">
          <tr>
            {canExpand && <th className="w-8 px-2 py-3" aria-label="Expand" />}
            {columns.map((column) => (
              <th
                key={column.key}
                className={clsx(
                  'px-4 py-3 text-left font-semibold text-gray-900 dark:text-gray-100',
                  column.className
                )}
              >
                {column.header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-gray-200 dark:divide-gray-700">
          {data.length === 0 ? (
            <tr>
              <td colSpan={colSpan} className="px-4 py-12 text-center text-gray-500 dark:text-gray-400">
                {emptyMessage}
              </td>
            </tr>
          ) : (
            data.map((row, rowIndex) => {
              const rowKey = keyExtractor(row);
              const isExpanded = canExpand && expandedRows.has(rowKey);
              return (
                <>
                  <tr
                    key={rowKey}
                    className={clsx(
                      hoverable && 'hover:bg-gray-50 dark:hover:bg-gray-800/50',
                      striped && rowIndex % 2 === 1 && 'bg-gray-50 dark:bg-gray-800/30',
                      (onRowClick || canExpand) && 'cursor-pointer'
                    )}
                    onClick={() => {
                      if (canExpand) toggleRow(row);
                      onRowClick?.(row);
                    }}
                  >
                    {canExpand && (
                      <td className="px-2 py-3 text-gray-400">
                        {isExpanded ? <ChevronDown className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}
                      </td>
                    )}
                    {columns.map((column) => (
                      <td key={column.key} className={clsx('px-4 py-3 text-gray-900 dark:text-gray-100', column.className)}>
                        {column.render ? column.render(row) : (row as any)[column.key]}
                      </td>
                    ))}
                  </tr>
                  {isExpanded && renderExpanded && (
                    <tr key={`${rowKey}-expanded`}>
                      <td colSpan={colSpan} className="p-0">
                        {renderExpanded(row)}
                      </td>
                    </tr>
                  )}
                </>
              );
            })
          )}
        </tbody>
      </table>
    </div>
  );
}