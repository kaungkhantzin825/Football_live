// Test script to check matches API
const axios = require('axios');

async function testMatchesAPI() {
    try {
        console.log('Testing Matches API...\n');
        
        // Force refresh to get latest data
        console.log('Refreshing data...');
        const refreshResponse = await axios.get('http://localhost:3000/api/refresh', { timeout: 60000 });
        
        if (refreshResponse.data.success) {
            console.log(`โ Successfully refreshed! Found ${refreshResponse.data.totalMatches} matches\n`);
            
            console.log('๐ LIVE MATCHES:');
            console.log('='.repeat(80));
            
            // Display first 10 matches
            const matches = refreshResponse.data.matches || refreshResponse.data.data || [];
            const displayMatches = matches.slice(0, 10);
            
            displayMatches.forEach((match, index) => {
                console.log(`\n${index + 1}. ${match.title || match.content || 'No title'}`);
                if (match.roomId) {
                    console.log(`   Room ID: ${match.roomId}`);
                    console.log(`   Schedule ID: ${match.scheduleId || 'N/A'}`);
                    console.log(`   Room URL: ${match.roomUrl}`);
                    console.log(`   Video API: ${match.videoApiUrl}`);
                    if (match.status) console.log(`   Status: ${match.status}`);
                    if (match.viewers) console.log(`   Viewers: ${match.viewers}`);
                }
            });
            
            console.log('\n' + '='.repeat(80));
            console.log(`\nTotal matches available: ${matches.length}`);
            console.log('\nโ Test completed successfully!');
            
        } else {
            console.log('โ Failed to refresh data');
        }
        
    } catch (error) {
        console.error('โ Error testing matches API:');
        console.error(error.message);
        if (error.response) {
            console.error('Response:', error.response.data);
        }
    }
}

testMatchesAPI();
