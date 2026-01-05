```
#Create a  task.
curl -k 'https://techsz.aoscdn.com/api/tasks/visual/external/watermark-remove' \
-H 'X-API-KEY: YOUR_API_KEY' \
-F 'sync=0' \
-F 'url=YOU_IMG_URL'

#Get the cutout result
#Polling requests using the following methods 1. The polling interval is set to 1 second, 2. The polling time does not exceed 30 seconds
curl -k 'https://techsz.aoscdn.com/api/tasks/visual/external/watermark-remove/{task_id}' \
-H 'X-API-KEY: YOUR_API_KEY' \
```