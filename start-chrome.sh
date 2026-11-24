ng serve &
SERVER_PID=$!

echo "Wait Angular..."

until curl -s http://localhost:4200/ > /dev/null; do
  sleep 1
done

echo "Open Google Chrome..."
open -a "Google Chrome" http://localhost:4200/

wait $SERVER_PID