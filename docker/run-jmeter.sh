docker run --rm \
-v $(pwd)/jmeter:/test \
--network host \
my-jmeter:5.6.3 \
jmeter \
-n \
-t /test/S01_BlazeDemo_HomePage.jmx \
-l /test/results/results.jtl \
-e \
-o /test/results/html-report
