package sqlc

import "github.com/jackc/pgx/v5/pgxpool"

// GetPool exposes the underlying connection pool for raw queries.
func (store *PostgreStore) GetPool() *pgxpool.Pool {
	return store.connPool
}

// GetDB exposes the underlying DBTX interface (pool or tx) for raw queries in transactions.
func (q *Queries) GetDB() DBTX {
	return q.db
}
