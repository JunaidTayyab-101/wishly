import {viteSingleFile} from 'vite-plugin-singlefile'
export default {
 plugins:[viteSingleFile()],
 server:{proxy:{'/api':'http://127.0.0.1:4194'}}
}
