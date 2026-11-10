import type {RemoteAppProps} from '@adaptive-history/shared-types';
import {ExplorePage} from '../../shell/src/components/SchoolWorkspace';

export default function StudentExplorePage({onNavigate}:Pick<RemoteAppProps,'onNavigate'>){
 return <ExplorePage role="STUDENT" onNavigate={onNavigate}/>;
}
