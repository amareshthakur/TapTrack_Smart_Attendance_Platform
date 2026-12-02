#!/bin/bash
# Run this script to export your current database data so it can be replicated on Windows.

echo "Exporting database data..."

# Ensure the db_seed directory exists
mkdir -p db_seed

# You may be prompted for your PostgreSQL password. 
# Make sure your PostgreSQL server is running before executing this!
pg_dump -U postgres -d attendance -h localhost -f db_seed/init.sql

if [ $? -eq 0 ]; then
    echo "Database successfully exported to db_seed/init.sql!"
    echo "This file will automatically be loaded by Docker or the Native setup script on Windows."
else
    echo "Failed to export the database. Please ensure your PostgreSQL service is running."
    echo "You might need to start it using: sudo systemctl start postgresql"
fi
